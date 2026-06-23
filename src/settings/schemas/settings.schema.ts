import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

@Schema({ timestamps: true })
export class Settings {
  @Prop({ required: true, unique: true, trim: true })
  id!: string;

  @Prop({ default: '' })
  telegramBotToken!: string;

  @Prop({ default: '' })
  telegramChatId!: string;

  @Prop({ default: '' })
  contactPhone!: string;

  @Prop({ default: '' })
  contactEmail!: string;

  @Prop({ default: '' })
  address!: string;

  @Prop({
    type: {
      telegram: { type: String, default: '' },
      instagram: { type: String, default: '' },
      youtube: { type: String, default: '' },
    },
    default: {},
  })
  socialLinks!: {
    telegram: string;
    instagram: string;
    youtube: string;
  };
}

export type SettingsDocument = HydratedDocument<Settings>;
export const SettingsSchema = SchemaFactory.createForClass(Settings);
