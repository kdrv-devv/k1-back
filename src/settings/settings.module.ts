import { forwardRef, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AuthModule } from '../auth/auth.module';
import { UsersModule } from '../users/users.module';
import { SettingsController } from './controllers/settings.controller';
import { SettingsRepository } from './repositories/settings.repository';
import { SettingsImageService } from './services/settings-image.service';
import { SettingsService } from './services/settings.service';
import { Settings, SettingsSchema } from './schemas/settings.schema';

@Module({
  imports: [
    AuthModule,
    forwardRef(() => UsersModule),
    MongooseModule.forFeature([
      { name: Settings.name, schema: SettingsSchema },
    ]),
  ],
  controllers: [SettingsController],
  providers: [SettingsRepository, SettingsService, SettingsImageService],
  exports: [SettingsRepository, SettingsService, MongooseModule],
})
export class SettingsModule {}
