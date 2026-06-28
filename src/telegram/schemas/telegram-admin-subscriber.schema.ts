import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';
import { USER_ROLES, type UserRole } from '../../shared/constants/user-roles';

@Schema({ timestamps: true })
export class TelegramAdminSubscriber {
  @Prop({ required: true, unique: true, trim: true })
  id!: string;

  @Prop({ required: true, unique: true, trim: true })
  telegramUserId!: string;

  @Prop({ required: true, trim: true })
  chatId!: string;

  @Prop({ default: '' })
  username?: string;

  @Prop({ default: '' })
  firstName?: string;

  @Prop({ default: '' })
  lastName?: string;

  @Prop({ required: true, trim: true })
  userId!: string;

  @Prop({ required: true, trim: true })
  fullName!: string;

  @Prop({ required: true, trim: true })
  phone!: string;

  @Prop({ required: true, enum: USER_ROLES, trim: true })
  role!: UserRole;

  @Prop({ default: true })
  isActive!: boolean;

  @Prop({ default: Date.now })
  linkedAt!: Date;

  @Prop({ default: Date.now })
  lastInteractionAt!: Date;

  @Prop({ type: Date, default: null })
  lastOrderClaimedAt?: Date | null;

  @Prop({ default: 0 })
  claimedOrdersCount!: number;
}

export type TelegramAdminSubscriberDocument =
  HydratedDocument<TelegramAdminSubscriber>;
export const TelegramAdminSubscriberSchema = SchemaFactory.createForClass(
  TelegramAdminSubscriber,
);
