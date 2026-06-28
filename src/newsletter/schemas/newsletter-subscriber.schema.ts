import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export const NEWSLETTER_STATUSES = ['active', 'unsubscribed'] as const;
export type NewsletterStatus = (typeof NEWSLETTER_STATUSES)[number];

@Schema({ timestamps: true })
export class NewsletterSubscriber {
  @Prop({ required: true, unique: true, lowercase: true, trim: true })
  email!: string;

  @Prop({ enum: NEWSLETTER_STATUSES, default: 'active' })
  status!: NewsletterStatus;

  @Prop({ type: Date, default: null })
  lastEmailSentAt?: Date | null;
}

export type NewsletterSubscriberDocument =
  HydratedDocument<NewsletterSubscriber>;
export const NewsletterSubscriberSchema = SchemaFactory.createForClass(
  NewsletterSubscriber,
);
