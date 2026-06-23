import {
  ConflictException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { UsersRepository } from '../../users/repositories/users.repository';
import { RegisterDto } from '../dto/register.dto';
import { LoginDto } from '../dto/login.dto';
import { RefreshDto } from '../dto/refresh.dto';
import {
  hashPassword,
  hashToken,
  verifyPassword,
  createToken,
} from '../../shared/utils/crypto';
import { toPublicUser } from '../utils/user.mapper';
import { AuthResponse } from '../interfaces/auth-response.interface';

const ACCESS_TOKEN_TTL_MS = 1000 * 60 * 30;

@Injectable()
export class AuthService {
  constructor(private readonly usersRepository: UsersRepository) {}

  async register(dto: RegisterDto): Promise<AuthResponse> {
    const existing = await this.usersRepository.findByPhone(dto.phone);
    if (existing) {
      throw new ConflictException('User already exists');
    }

    const user = await this.usersRepository.create({
      fullName: dto.fullName,
      phone: dto.phone,
      passwordHash: hashPassword(dto.password),
      role: 'user',
      isBlocked: false,
    });

    const tokens = this.issueTokens(user.id);
    await this.usersRepository.updateTokens(user.id, {
      accessTokenHash: hashToken(tokens.accessToken),
      accessTokenExpiresAt: new Date(Date.now() + ACCESS_TOKEN_TTL_MS),
      refreshTokenHash: hashToken(tokens.refreshToken),
      refreshTokenExpiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24 * 30),
      lastLoginAt: new Date(),
    });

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
    const user = await this.usersRepository.findByPhone(dto.phone);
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
      refreshTokenExpiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24 * 30),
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
      refreshTokenExpiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24 * 30),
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
}
