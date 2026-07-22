import { forwardRef, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { UsersModule } from '../users/users.module';
import { AuthController } from './controllers/auth.controller';
import { AuthService } from './services/auth.service';
import { DevSmsService } from './services/devsms.service';
import { AuthSessionsRepository } from './repositories/auth-sessions.repository';
import { AuthTokenGuard } from './guards/auth-token.guard';
import { RolesGuard } from './guards/roles.guard';
import {
  AuthVerification,
  AuthVerificationSchema,
} from './schemas/auth-verification.schema';
import { AuthSession, AuthSessionSchema } from './schemas/auth-session.schema';

@Module({
  imports: [
    forwardRef(() => UsersModule),
    MongooseModule.forFeature([
      { name: AuthVerification.name, schema: AuthVerificationSchema },
      { name: AuthSession.name, schema: AuthSessionSchema },
    ]),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    AuthSessionsRepository,
    DevSmsService,
    AuthTokenGuard,
    RolesGuard,
  ],
  exports: [AuthService, AuthSessionsRepository, AuthTokenGuard, RolesGuard],
})
export class AuthModule {}
