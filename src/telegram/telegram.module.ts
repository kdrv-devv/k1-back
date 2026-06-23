import { Module } from '@nestjs/common';
import { SettingsModule } from '../settings/settings.module';
import { TelegramService } from './services/telegram.service';

@Module({
  imports: [SettingsModule],
  providers: [TelegramService],
  exports: [TelegramService],
})
export class TelegramModule {}
