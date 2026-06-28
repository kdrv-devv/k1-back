import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

@Schema({ _id: false })
export class PromotionSettings {
  @Prop({ default: true })
  enabled!: boolean;

  @Prop({ default: '' })
  title!: string;

  @Prop({ default: '' })
  description!: string;

  @Prop({ default: '' })
  image!: string;

  @Prop({ default: '-10%' })
  discountLabel!: string;
}

export const PromotionSettingsSchema =
  SchemaFactory.createForClass(PromotionSettings);

@Schema({ _id: false })
export class NewsletterSettings {
  @Prop({ default: 'Yangiliklar' })
  title!: string;

  @Prop({ default: '' })
  description!: string;
}

export const NewsletterSettingsSchema =
  SchemaFactory.createForClass(NewsletterSettings);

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

  @Prop({ type: PromotionSettingsSchema, default: {} })
  promotion!: PromotionSettings;

  @Prop({ type: NewsletterSettingsSchema, default: {} })
  newsletter!: NewsletterSettings;
}

export type SettingsDocument = HydratedDocument<Settings>;
export const SettingsSchema = SchemaFactory.createForClass(Settings);
