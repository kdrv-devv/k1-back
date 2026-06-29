import { forwardRef, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { OrdersModule } from '../orders/orders.module';
import { SettingsModule } from '../settings/settings.module';
import { UsersModule } from '../users/users.module';
import { TelegramRepository } from './repositories/telegram.repository';
import {
  TelegramAdminSubscriber,
  TelegramAdminSubscriberSchema,
} from './schemas/telegram-admin-subscriber.schema';
import {
  TelegramBotState,
  TelegramBotStateSchema,
} from './schemas/telegram-bot-state.schema';
import { TelegramController } from './controllers/telegram.controller';
import { TelegramService } from './services/telegram.service';

@Module({
  imports: [
    SettingsModule,
    UsersModule,
    forwardRef(() => OrdersModule),
    MongooseModule.forFeature([
      { name: TelegramAdminSubscriber.name, schema: TelegramAdminSubscriberSchema },
      { name: TelegramBotState.name, schema: TelegramBotStateSchema },
    ]),
  ],
  controllers: [TelegramController],
  providers: [TelegramRepository, TelegramService],
  exports: [TelegramRepository, TelegramService],
})
export class TelegramModule {}
