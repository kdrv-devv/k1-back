import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import {
  TelegramAdminSubscriber,
  TelegramAdminSubscriberDocument,
} from '../schemas/telegram-admin-subscriber.schema';
import {
  TelegramBotState,
  TelegramBotStateDocument,
} from '../schemas/telegram-bot-state.schema';
import { ADMIN_PANEL_ROLES, type UserRole } from '../../shared/constants/user-roles';

const TELEGRAM_BOT_STATE_ID = 'telegram-bot-state';

@Injectable()
export class TelegramRepository {
  constructor(
    @InjectModel(TelegramAdminSubscriber.name)
    private readonly subscriberModel: Model<TelegramAdminSubscriberDocument>,
    @InjectModel(TelegramBotState.name)
    private readonly stateModel: Model<TelegramBotStateDocument>,
  ) {}

  async findActiveRecipients(): Promise<TelegramAdminSubscriber[]> {
    return this.subscriberModel
      .find({ isActive: true, role: { $in: ADMIN_PANEL_ROLES } })
      .lean<TelegramAdminSubscriber[]>()
      .exec();
  }

  async countActiveRecipients(): Promise<number> {
    return this.subscriberModel
      .countDocuments({ isActive: true, role: { $in: ADMIN_PANEL_ROLES } })
      .exec();
  }

  async findByTelegramUserId(
    telegramUserId: string,
  ): Promise<TelegramAdminSubscriber | null> {
    return this.subscriberModel
      .findOne({ telegramUserId })
      .lean<TelegramAdminSubscriber>()
      .exec();
  }

  async upsertSubscriber(
    payload: {
      telegramUserId: string;
      chatId: string;
      username?: string;
      firstName?: string;
      lastName?: string;
      userId: string;
      fullName: string;
      phone: string;
      role: UserRole;
    },
  ): Promise<TelegramAdminSubscriber> {
    return this.subscriberModel
      .findOneAndUpdate(
        { telegramUserId: payload.telegramUserId },
        {
          $set: {
            chatId: payload.chatId,
            username: payload.username ?? '',
            firstName: payload.firstName ?? '',
            lastName: payload.lastName ?? '',
            userId: payload.userId,
            fullName: payload.fullName,
            phone: payload.phone,
            role: payload.role,
            isActive: true,
            linkedAt: new Date(),
            lastInteractionAt: new Date(),
          },
          $setOnInsert: {
            id: `tg-admin-${payload.telegramUserId}`,
            claimedOrdersCount: 0,
          },
        },
        {
          upsert: true,
          returnDocument: 'after',
        },
      )
      .lean<TelegramAdminSubscriber>()
      .exec() as Promise<TelegramAdminSubscriber>;
  }

  async touchInteraction(telegramUserId: string): Promise<void> {
    await this.subscriberModel
      .updateOne(
        { telegramUserId },
        { $set: { lastInteractionAt: new Date() } },
      )
      .exec();
  }

  async markOrderClaimed(telegramUserId: string): Promise<void> {
    await this.subscriberModel
      .updateOne(
        { telegramUserId },
        {
          $set: {
            lastInteractionAt: new Date(),
            lastOrderClaimedAt: new Date(),
          },
          $inc: { claimedOrdersCount: 1 },
        },
      )
      .exec();
  }

  async getLastUpdateId(): Promise<number> {
    const state = await this.stateModel
      .findOne({ id: TELEGRAM_BOT_STATE_ID })
      .lean<TelegramBotState>()
      .exec();
    return state?.lastUpdateId ?? 0;
  }

  async saveLastUpdateId(lastUpdateId: number): Promise<void> {
    await this.stateModel
      .findOneAndUpdate(
        { id: TELEGRAM_BOT_STATE_ID },
        {
          $set: {
            lastUpdateId,
            lastPolledAt: new Date(),
          },
        },
        {
          upsert: true,
          returnDocument: 'after',
        },
      )
      .exec();
  }
}
