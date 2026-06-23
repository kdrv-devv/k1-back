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

interface RequestWithUser extends Request {
  user?: { id: string; phone: string; role: string };
}

@Injectable()
export class AuthTokenGuard implements CanActivate {
  constructor(private readonly usersRepository: UsersRepository) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestWithUser>();
    const authorization = request.headers.authorization;

    if (!authorization?.startsWith('Bearer ')) {
      throw new UnauthorizedException('Missing access token');
    }

    const accessToken = authorization.slice('Bearer '.length);
    const user = await this.usersRepository.findByAccessTokenHash(
      hashToken(accessToken),
    );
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
