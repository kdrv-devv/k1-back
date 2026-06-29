import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { randomInt } from 'crypto';
import { Model } from 'mongoose';
import { UsersRepository } from '../../users/repositories/users.repository';
import { RegisterDto } from '../dto/register.dto';
import { LoginDto } from '../dto/login.dto';
import { RefreshDto } from '../dto/refresh.dto';
import { RequestRegisterCodeDto } from '../dto/request-register-code.dto';
import { VerifyRegisterCodeDto } from '../dto/verify-register-code.dto';
import {
  hashPassword,
  hashToken,
  verifyPassword,
  createToken,
} from '../../shared/utils/crypto';
import { toPublicUser } from '../utils/user.mapper';
import { AuthResponse } from '../interfaces/auth-response.interface';
import {
  AuthVerification,
  AuthVerificationDocument,
} from '../schemas/auth-verification.schema';
import { DevSmsService } from './devsms.service';

const ACCESS_TOKEN_TTL_MS = 1000 * 60 * 30;
const REFRESH_TOKEN_TTL_MS = 1000 * 60 * 60 * 24 * 30;
const OTP_TTL_MS = 1000 * 60 * 5;
const OTP_RESEND_COOLDOWN_MS = 1000 * 60;
const OTP_WINDOW_MS = 1000 * 60 * 60;
const OTP_MAX_SENDS_PER_WINDOW = 5;
const OTP_MAX_VERIFY_ATTEMPTS = 5;

@Injectable()
export class AuthService {
  constructor(
    private readonly usersRepository: UsersRepository,
    private readonly devSmsService: DevSmsService,
    @InjectModel(AuthVerification.name)
    private readonly authVerificationModel: Model<AuthVerificationDocument>,
  ) {}

  async register(_dto: RegisterDto): Promise<AuthResponse> {
    throw new BadRequestException('Phone verification is required');
  }

  async requestRegisterCode(dto: RequestRegisterCodeDto) {
    const phone = this.normalizePhone(dto.phone);
    const existing = await this.findUserByPhoneInput(dto.phone);
    if (existing) {
      throw new ConflictException('User already exists');
    }

    const now = new Date();
    const existingVerification = await this.authVerificationModel
      .findOne({ phone })
      .lean<AuthVerification>()
      .exec();

    if (
      existingVerification &&
      existingVerification.nextSendAt.getTime() > now.getTime()
    ) {
      throw this.tooManyRequests('Please wait before requesting a new code');
    }

    const windowStartedAt =
      existingVerification &&
      now.getTime() - existingVerification.windowStartedAt.getTime() <
        OTP_WINDOW_MS
        ? existingVerification.windowStartedAt
        : now;
    const sendCount =
      existingVerification &&
      windowStartedAt.getTime() ===
        existingVerification.windowStartedAt.getTime()
        ? existingVerification.sendCount
        : 0;

    if (sendCount >= OTP_MAX_SENDS_PER_WINDOW) {
      throw this.tooManyRequests('SMS limit reached. Try again later');
    }

    const code = String(randomInt(100000, 1000000));
    const smsResult = await this.devSmsService.sendVerificationCode(phone, code);

    await this.authVerificationModel
      .findOneAndUpdate(
        { phone },
        {
          $set: {
            phone,
            fullName: dto.fullName.trim(),
            passwordHash: hashPassword(dto.password),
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

  async verifyRegisterCode(dto: VerifyRegisterCodeDto): Promise<AuthResponse> {
    const phone = this.normalizePhone(dto.phone);
    const verification = await this.authVerificationModel
      .findOne({ phone })
      .lean<AuthVerification>()
      .exec();

    if (!verification || verification.expiresAt.getTime() < Date.now()) {
      throw new BadRequestException('Verification code expired');
    }

    if (verification.attempts >= OTP_MAX_VERIFY_ATTEMPTS) {
      throw this.tooManyRequests('Too many verification attempts');
    }

    if (verification.codeHash !== hashToken(dto.code)) {
      await this.authVerificationModel
        .updateOne({ phone }, { $inc: { attempts: 1 } })
        .exec();
      throw new BadRequestException('Invalid verification code');
    }

    const existing = await this.findUserByPhoneInput(phone);
    if (existing) {
      await this.authVerificationModel.deleteOne({ phone }).exec();
      throw new ConflictException('User already exists');
    }

    const user = await this.usersRepository.create({
      fullName: verification.fullName,
      phone,
      passwordHash: verification.passwordHash,
      role: 'user',
      isBlocked: false,
    });

    const tokens = this.issueTokens(user.id);
    await this.usersRepository.updateTokens(user.id, {
      accessTokenHash: hashToken(tokens.accessToken),
      accessTokenExpiresAt: new Date(Date.now() + ACCESS_TOKEN_TTL_MS),
      refreshTokenHash: hashToken(tokens.refreshToken),
      refreshTokenExpiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_MS),
      lastLoginAt: new Date(),
    });
    await this.authVerificationModel.deleteOne({ phone }).exec();

    return {
      user: toPublicUser({
        ...user,
        phoneVerified: true,
        lastLoginAt: new Date(),
      }),
      ...tokens,
    };
  }

  async login(dto: LoginDto): Promise<AuthResponse> {
    const user = await this.findUserByPhoneInput(dto.phone);
    if (!user || !verifyPassword(dto.password, user.passwordHash)) {
      throw new UnauthorizedException('Invalid credentials');
    }
    if (user.isBlocked) {
      throw new ForbiddenException('User is blocked');
    }

    const tokens = this.issueTokens(user.id);
    await this.usersRepository.updateTokens(user.id, {
      accessTokenHash: hashToken(tokens.accessToken),
      accessTokenExpiresAt: new Date(Date.now() + ACCESS_TOKEN_TTL_MS),
      refreshTokenHash: hashToken(tokens.refreshToken),
      refreshTokenExpiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_MS),
      lastLoginAt: new Date(),
    });

    return {
      user: toPublicUser({ ...user, lastLoginAt: new Date() }),
      ...tokens,
    };
  }

  async refresh(dto: RefreshDto): Promise<AuthResponse> {
    const refreshTokenHash = hashToken(dto.refreshToken);
    const user =
      await this.usersRepository.findByRefreshTokenHash(refreshTokenHash);
    if (
      !user ||
      !user.refreshTokenExpiresAt ||
      user.refreshTokenExpiresAt.getTime() < Date.now()
    ) {
      throw new UnauthorizedException('Invalid refresh token');
    }
    if (user.isBlocked) {
      throw new ForbiddenException('User is blocked');
    }

    const tokens = this.issueTokens(user.id);
    await this.usersRepository.updateTokens(user.id, {
      accessTokenHash: hashToken(tokens.accessToken),
      accessTokenExpiresAt: new Date(Date.now() + ACCESS_TOKEN_TTL_MS),
      refreshTokenHash: hashToken(tokens.refreshToken),
      refreshTokenExpiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_MS),
      lastLoginAt: user.lastLoginAt ?? new Date(),
    });

    return {
      user: toPublicUser(user),
      ...tokens,
    };
  }

  async logout(accessToken: string): Promise<{ success: true }> {
    const user = await this.usersRepository.findByAccessTokenHash(
      hashToken(accessToken),
    );
    if (user) {
      await this.usersRepository.clearTokens(user.id);
    }

    return { success: true };
  }

  async me(accessToken: string) {
    const user = await this.usersRepository.findByAccessTokenHash(
      hashToken(accessToken),
    );
    if (!user) {
      throw new UnauthorizedException('Invalid access token');
    }
    if (user.isBlocked) {
      throw new ForbiddenException('User is blocked');
    }

    return toPublicUser(user);
  }

  private issueTokens(userId: string) {
    const accessToken = createToken(`atk_${userId}`);
    const refreshToken = createToken(`rtk_${userId}`);
    return { accessToken, refreshToken };
  }

  private normalizePhone(phone: unknown): string {
    if (typeof phone !== 'string' || !phone.trim()) {
      throw new BadRequestException('Phone number is required');
    }

    const digits = phone.replace(/\D/g, '');

    if (digits.length === 9) {
      return `998${digits}`;
    }

    if (digits.length === 10 && digits.startsWith('0')) {
      return `998${digits.slice(1)}`;
    }

    if (digits.length >= 11 && digits.length <= 15) {
      return digits;
    }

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
