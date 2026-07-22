import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Request } from 'express';
import { UsersRepository } from '../../users/repositories/users.repository';
import { hashToken } from '../../shared/utils/crypto';
import { AuthSessionsRepository } from '../repositories/auth-sessions.repository';

interface RequestWithUser extends Request {
  user?: { id: string; phone: string; role: string };
}

@Injectable()
export class AuthTokenGuard implements CanActivate {
  constructor(
    private readonly usersRepository: UsersRepository,
    private readonly authSessionsRepository: AuthSessionsRepository,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestWithUser>();
    const authorization = request.headers.authorization;

    if (!authorization?.startsWith('Bearer ')) {
      throw new UnauthorizedException('Missing access token');
    }

    const accessToken = authorization.slice('Bearer '.length);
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

    request.user = {
      id: user.id,
      phone: user.phone,
      role: user.role,
    };

    return true;
  }
}
