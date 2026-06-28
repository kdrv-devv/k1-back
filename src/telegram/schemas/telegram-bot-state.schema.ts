import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

@Schema({ timestamps: true })
export class TelegramBotState {
  @Prop({ required: true, unique: true, trim: true })
  id!: string;

  @Prop({ default: 0 })
  lastUpdateId!: number;

  @Prop({ type: Date, default: null })
  lastPolledAt?: Date | null;
}

export type TelegramBotStateDocument = HydratedDocument<TelegramBotState>;
export const TelegramBotStateSchema =
  SchemaFactory.createForClass(TelegramBotState);
