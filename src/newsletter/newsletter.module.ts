import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AuthModule } from '../auth/auth.module';
import { UsersModule } from '../users/users.module';
import { NewsletterController } from './controllers/newsletter.controller';
import { NewsletterRepository } from './repositories/newsletter.repository';
import {
  NewsletterCampaign,
  NewsletterCampaignSchema,
} from './schemas/newsletter-campaign.schema';
import {
  NewsletterSubscriber,
  NewsletterSubscriberSchema,
} from './schemas/newsletter-subscriber.schema';
import { NewsletterEmailService } from './services/newsletter-email.service';
import { NewsletterService } from './services/newsletter.service';

@Module({
  imports: [
    AuthModule,
    UsersModule,
    MongooseModule.forFeature([
      {
        name: NewsletterSubscriber.name,
        schema: NewsletterSubscriberSchema,
      },
      {
        name: NewsletterCampaign.name,
        schema: NewsletterCampaignSchema,
      },
    ]),
  ],
  controllers: [NewsletterController],
  providers: [NewsletterRepository, NewsletterEmailService, NewsletterService],
})
export class NewsletterModule {}
