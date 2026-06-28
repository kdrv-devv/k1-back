import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export const NEWSLETTER_CAMPAIGN_STATUSES = ['sent', 'partial', 'failed'] as const;
export type NewsletterCampaignStatus =
  (typeof NEWSLETTER_CAMPAIGN_STATUSES)[number];

@Schema({ timestamps: true })
export class NewsletterCampaign {
  @Prop({ required: true, trim: true })
  subject!: string;

  @Prop({ required: true, trim: true })
  message!: string;

  @Prop({ required: true, default: 0 })
  recipientsCount!: number;

  @Prop({ required: true, default: 0 })
  sentCount!: number;

  @Prop({ required: true, default: 0 })
  failedCount!: number;

  @Prop({ enum: NEWSLETTER_CAMPAIGN_STATUSES, required: true })
  status!: NewsletterCampaignStatus;
}

export type NewsletterCampaignDocument =
  HydratedDocument<NewsletterCampaign>;
export const NewsletterCampaignSchema =
  SchemaFactory.createForClass(NewsletterCampaign);
