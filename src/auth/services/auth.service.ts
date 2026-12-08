import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { randomInt } from 'crypto';
import { Model } from 'mongoose';
import { UsersRepository } from '../../users/repositories/users.repository';
import { User } from '../../users/schemas/user.schema';
import { RegisterDto } from '../dto/register.dto';
import { LoginDto } from '../dto/login.dto';
import { RefreshDto } from '../dto/refresh.dto';
import { RequestRegisterCodeDto } from '../dto/request-register-code.dto';
import { VerifyRegisterCodeDto } from '../dto/verify-register-code.dto';
import { RequestLoginCodeDto } from '../dto/request-login-code.dto';
import { VerifyLoginCodeDto } from '../dto/verify-login-code.dto';
import { CompletePartnerRegistrationDto } from '../dto/complete-partner-registration.dto';
import { PARTNER_CABINET_ROLES } from '../../shared/constants/user-roles';
import {
  createToken,
  hashPassword,
  hashToken,
  verifyPassword,
} from '../../shared/utils/crypto';
import { toPublicUser } from '../utils/user.mapper';
import { AuthResponse } from '../interfaces/auth-response.interface';
import {
  AuthVerification,
  AuthVerificationDocument,
} from '../schemas/auth-verification.schema';
import { AuthSessionsRepository } from '../repositories/auth-sessions.repository';
import { DevSmsService } from './devsms.service';

const ACCESS_TOKEN_TTL_MS = 1000 * 60 * 30;
const REFRESH_TOKEN_TTL_MS = 1000 * 60 * 60 * 24 * 30;
const OTP_TTL_MS = 1000 * 60 * 5;
const OTP_RESEND_COOLDOWN_MS = 1000 * 60;
const OTP_WINDOW_MS = 1000 * 60 * 60;
const OTP_MAX_SENDS_PER_WINDOW = 5;
const OTP_MAX_VERIFY_ATTEMPTS = 5;

type VerificationPurpose = 'login' | 'register' | 'partner';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersRepository: UsersRepository,
    private readonly authSessionsRepository: AuthSessionsRepository,
    private readonly devSmsService: DevSmsService,
    @InjectModel(AuthVerification.name)
    private readonly authVerificationModel: Model<AuthVerificationDocument>,
  ) {}

  register(dto: RegisterDto): Promise<AuthResponse> {
    void dto;
    return Promise.reject(
      new BadRequestException('Phone verification is required'),
    );
  }

  async requestRegisterCode(dto: RequestRegisterCodeDto) {
    const existing = await this.findUserByPhoneInput(dto.phone);
    if (existing) {
      throw new ConflictException('User already exists');
    }

    return this.requestVerificationCode({
      phone: dto.phone,
      purpose: 'register',
      fullName: dto.fullName,
    });
  }

  async requestLoginCode(dto: RequestLoginCodeDto) {
    const user = await this.findUserByPhoneInput(dto.phone);
    if (!user) {
      throw new NotFoundException('User not found');
    }
    if (user.isBlocked) {
      throw new ForbiddenException('User is blocked');
    }

    return this.requestVerificationCode({ phone: dto.phone, purpose: 'login' });
  }

  async verifyRegisterCode(dto: VerifyRegisterCodeDto): Promise<AuthResponse> {
    const verification = await this.verifyCode(dto.phone, dto.code, 'register');
    const existing = await this.findUserByPhoneInput(dto.phone);
    if (existing) {
      await this.authVerificationModel
        .deleteOne({ phone: verification.phone })
        .exec();
      throw new ConflictException('User already exists');
    }

    const user = await this.usersRepository.create({
      id: verification.phone,
      fullName: verification.fullName ?? 'K1 Shop user',
      phone: verification.phone,
      passwordHash: hashPassword(createToken('passwordless')),
      role: 'user',
      phoneVerified: true,
      isBlocked: false,
    });
    await this.authVerificationModel
      .deleteOne({ phone: verification.phone })
      .exec();
    return this.createSessionResponse(user);
  }

  async verifyLoginCode(dto: VerifyLoginCodeDto): Promise<AuthResponse> {
    const verification = await this.verifyCode(dto.phone, dto.code, 'login');
    const user = await this.findUserByPhoneInput(verification.phone);
    if (!user) {
      throw new NotFoundException('User not found');
    }
    if (user.isBlocked) {
      throw new ForbiddenException('User is blocked');
    }

    await this.authVerificationModel
      .deleteOne({ phone: verification.phone })
      .exec();
    return this.createSessionResponse(user);
  }

  async requestPartnerCode(dto: RequestLoginCodeDto) {
    const phone = this.normalizePhone(dto.phone);
    if (!/^998\d{9}$/.test(phone))
      throw new BadRequestException('Invalid phone number');
    const user = await this.findUserByPhoneInput(phone);
    if (user?.isBlocked) throw new ForbiddenException('User is blocked');
    if (
      user &&
      user.role !== 'user' &&
      !PARTNER_CABINET_ROLES.includes(user.role)
    ) {
      throw new ForbiddenException(
        'This account cannot use the partner cabinet',
      );
    }
    return this.requestVerificationCode({ phone, purpose: 'partner' });
  }

  async verifyPartnerCode(
    dto: VerifyLoginCodeDto,
  ): Promise<
    AuthResponse | { registrationRequired: true; registrationToken: string }
  > {
    const phone = this.normalizePhone(dto.phone);
    if (!/^998\d{9}$/.test(phone))
      throw new BadRequestException('Invalid phone number');
    const verification = await this.verifyCode(phone, dto.code, 'partner');
    const user = await this.findUserByPhoneInput(verification.phone);
    if (user?.isBlocked) throw new ForbiddenException('User is blocked');
    if (
      user &&
      user.role !== 'user' &&
      !PARTNER_CABINET_ROLES.includes(user.role)
    ) {
      throw new ForbiddenException(
        'This account cannot use the partner cabinet',
      );
    }
    if (user && PARTNER_CABINET_ROLES.includes(user.role)) {
      await this.authVerificationModel
        .deleteOne({ phone: verification.phone })
        .exec();
      const verifiedUser = user.phoneVerified
        ? user
        : await this.usersRepository.updateById(user.id, {
            phoneVerified: true,
          });
      return this.createSessionResponse(verifiedUser ?? user);
    }

    const registrationToken = createToken('partner_reg');
    await this.authVerificationModel
      .updateOne(
        { phone: verification.phone, purpose: 'partner' },
        {
          $set: {
            purpose: 'partner-complete',
            codeHash: hashToken(registrationToken),
            expiresAt: new Date(Date.now() + 1000 * 60 * 15),
          },
        },
      )
      .exec();
    return { registrationRequired: true, registrationToken };
  }

  async completePartnerRegistration(
    dto: CompletePartnerRegistrationDto,
  ): Promise<AuthResponse> {
    const tokenHash = hashToken(dto.registrationToken);
    const verification = await this.authVerificationModel
      .findOne({
        purpose: 'partner-complete',
        codeHash: tokenHash,
        expiresAt: { $gt: new Date() },
      })
      .lean<AuthVerification>()
      .exec();
    if (!verification)
      throw new UnauthorizedException('Registration session expired');

    const existing = await this.findUserByPhoneInput(verification.phone);
    if (existing?.isBlocked) throw new ForbiddenException('User is blocked');
    if (existing && existing.role !== 'user')
      throw new ConflictException('Account already exists');
    const fullName = `${dto.firstName.trim()} ${dto.lastName.trim()}`;
    const user = existing
      ? await this.usersRepository.promoteToPartner(
          existing.id,
          fullName,
          dto.region,
        )
      : await this.usersRepository.create({
          id: verification.phone,
          fullName,
          region: dto.region,
          phone: verification.phone,
          passwordHash: hashPassword(createToken('passwordless')),
          role: 'partner',
          phoneVerified: true,
          isBlocked: false,
        });
    if (!user)
      throw new ConflictException('Account changed during registration');
    await this.authVerificationModel
      .deleteOne({ phone: verification.phone, codeHash: tokenHash })
      .exec();
    return this.createSessionResponse(user);
  }

  async login(dto: LoginDto): Promise<AuthResponse> {
    const user = await this.findUserByPhoneInput(dto.phone);
    if (!user || !verifyPassword(dto.password, user.passwordHash)) {
      throw new UnauthorizedException('Invalid credentials');
    }
    if (user.isBlocked) {
      throw new ForbiddenException('User is blocked');
    }

    return this.createSessionResponse(user);
  }

  async refresh(dto: RefreshDto): Promise<AuthResponse> {
    const session = await this.authSessionsRepository.findByRefreshTokenHash(
      hashToken(dto.refreshToken),
    );
    const user = session
      ? await this.usersRepository.findById(session.userId)
      : null;
    if (!session || !user) {
      throw new UnauthorizedException('Invalid refresh token');
    }
    if (user.isBlocked) {
      throw new ForbiddenException('User is blocked');
    }

    const accessToken = createToken(`atk_${user.id}`);
    await this.authSessionsRepository.addAccessToken(
      hashToken(dto.refreshToken),
      hashToken(accessToken),
      new Date(Date.now() + ACCESS_TOKEN_TTL_MS),
    );

    return {
      user: toPublicUser(user),
      accessToken,
      refreshToken: dto.refreshToken,
    };
  }

  async logout(accessToken: string): Promise<{ success: true }> {
    if (accessToken) {
      await this.authSessionsRepository.deleteByAccessTokenHash(
        hashToken(accessToken),
      );
    }
    return { success: true };
  }

  async me(accessToken: string) {
    const session = await this.authSessionsRepository.findByAccessTokenHash(
      hashToken(accessToken),
    );
    const user = session
      ? await this.usersRepository.findById(session.userId)
      : null;
    if (!user) {
      throw new UnauthorizedException('Invalid access token');
    }
    if (user.isBlocked) {
      throw new ForbiddenException('User is blocked');
    }
    return toPublicUser(user);
  }

  private async createSessionResponse(user: User): Promise<AuthResponse> {
    const accessToken = createToken(`atk_${user.id}`);
    const refreshToken = createToken(`rtk_${user.id}`);
    const now = Date.now();
    await this.authSessionsRepository.create({
      userId: user.id,
      accessTokens: [
        {
          hash: hashToken(accessToken),
          expiresAt: new Date(now + ACCESS_TOKEN_TTL_MS),
        },
      ],
      refreshTokenHash: hashToken(refreshToken),
      refreshTokenExpiresAt: new Date(now + REFRESH_TOKEN_TTL_MS),
    });
    await this.usersRepository.updateById(user.id, { lastLoginAt: new Date() });

    return {
      user: toPublicUser({ ...user, lastLoginAt: new Date() }),
      accessToken,
      refreshToken,
    };
  }

  private async requestVerificationCode(input: {
    phone: string;
    purpose: VerificationPurpose;
    fullName?: string;
  }) {
    const phone = this.normalizePhone(input.phone);
    const now = new Date();
    const existing = await this.authVerificationModel
      .findOne({ phone })
      .lean<AuthVerification>()
      .exec();
    if (existing && existing.nextSendAt.getTime() > now.getTime()) {
      throw this.tooManyRequests('Please wait before requesting a new code');
    }
    const windowStartedAt =
      existing &&
      now.getTime() - existing.windowStartedAt.getTime() < OTP_WINDOW_MS
        ? existing.windowStartedAt
        : now;
    const sendCount =
      existing &&
      windowStartedAt.getTime() === existing.windowStartedAt.getTime()
        ? existing.sendCount
        : 0;
    if (sendCount >= OTP_MAX_SENDS_PER_WINDOW) {
      throw this.tooManyRequests('SMS limit reached. Try again later');
    }

    const code = String(randomInt(1000, 10000));
    const smsResult = await this.devSmsService.sendVerificationCode(
      phone,
      code,
    );
    await this.authVerificationModel
      .findOneAndUpdate(
        { phone },
        {
          $set: {
            phone,
            purpose: input.purpose,
            fullName: input.fullName?.trim(),
            codeHash: hashToken(code),
            expiresAt: new Date(now.getTime() + OTP_TTL_MS),
            nextSendAt: new Date(now.getTime() + OTP_RESEND_COOLDOWN_MS),
            windowStartedAt,
            sendCount: sendCount + 1,
            attempts: 0,
            lastSmsId: smsResult.smsId,
            lastRequestId: smsResult.requestId,
          },
        },
        { upsert: true, returnDocument: 'after' },
      )
      .exec();
    return {
      success: true,
      expiresInSeconds: OTP_TTL_MS / 1000,
      retryAfterSeconds: OTP_RESEND_COOLDOWN_MS / 1000,
    };
  }

  private async verifyCode(
    phoneInput: string,
    code: string,
    purpose: VerificationPurpose,
  ) {
    const phone = this.normalizePhone(phoneInput);
    const verification = await this.authVerificationModel
      .findOne({ phone })
      .lean<AuthVerification>()
      .exec();
    if (
      !verification ||
      verification.purpose !== purpose ||
      verification.expiresAt.getTime() < Date.now()
    ) {
      throw new BadRequestException('Verification code expired');
    }
    if (verification.attempts >= OTP_MAX_VERIFY_ATTEMPTS) {
      throw this.tooManyRequests('Too many verification attempts');
    }
    if (verification.codeHash !== hashToken(code)) {
      await this.authVerificationModel
        .updateOne({ phone }, { $inc: { attempts: 1 } })
        .exec();
      throw new BadRequestException('Invalid verification code');
    }
    return verification;
  }

  private normalizePhone(phone: unknown): string {
    if (typeof phone !== 'string' || !phone.trim())
      throw new BadRequestException('Phone number is required');
    const digits = phone.replace(/\D/g, '');
    if (digits.length === 9) return `998${digits}`;
    if (digits.length === 10 && digits.startsWith('0'))
      return `998${digits.slice(1)}`;
    if (digits.length >= 11 && digits.length <= 15) return digits;
    throw new BadRequestException('Invalid phone number');
  }

  private async findUserByPhoneInput(phoneInput: unknown) {
    const normalizedPhone = this.normalizePhone(phoneInput);
    const rawPhone = typeof phoneInput === 'string' ? phoneInput.trim() : '';
    return (
      (await this.usersRepository.findByPhone(normalizedPhone)) ??
      (await this.usersRepository.findByPhone(`+${normalizedPhone}`)) ??
      (rawPhone ? await this.usersRepository.findByPhone(rawPhone) : null)
    );
  }

  private tooManyRequests(message: string) {
    return new HttpException(message, HttpStatus.TOO_MANY_REQUESTS);
  }
}
