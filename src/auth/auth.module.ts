import { forwardRef, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { UsersModule } from '../users/users.module';
import { AuthController } from './controllers/auth.controller';
import { AuthService } from './services/auth.service';
import { DevSmsService } from './services/devsms.service';
import { AuthTokenGuard } from './guards/auth-token.guard';
import { RolesGuard } from './guards/roles.guard';
import {
  AuthVerification,
  AuthVerificationSchema,
} from './schemas/auth-verification.schema';

@Module({
  imports: [
    forwardRef(() => UsersModule),
    MongooseModule.forFeature([
      { name: AuthVerification.name, schema: AuthVerificationSchema },
    ]),
  ],
  controllers: [AuthController],
  providers: [AuthService, DevSmsService, AuthTokenGuard, RolesGuard],
  exports: [AuthService, AuthTokenGuard, RolesGuard],
})
export class AuthModule {}
