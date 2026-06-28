import { BadRequestException, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { SubscribeNewsletterDto } from '../dto/subscribe-newsletter.dto';
import { SendNewsletterCampaignDto } from '../dto/send-newsletter-campaign.dto';
import { NewsletterRepository } from '../repositories/newsletter.repository';
import { NewsletterEmailService } from './newsletter-email.service';

type ListSubscribersQuery = {
  page?: string;
  limit?: string;
  search?: string;
  sortBy?: string;
  sortOrder?: string;
};

@Injectable()
export class NewsletterService {
  constructor(
    private readonly newsletterRepository: NewsletterRepository,
    private readonly newsletterEmailService: NewsletterEmailService,
  ) {}

  async subscribe(dto: SubscribeNewsletterDto) {
    const subscriber = await this.newsletterRepository.subscribe(
      dto.email.trim().toLowerCase(),
    );

    return {
      success: true,
      subscriber,
    };
  }

  findSubscribers(query: ListSubscribersQuery) {
    return this.newsletterRepository.findAllSubscribers(query);
  }

  findCampaigns(query: ListSubscribersQuery) {
    return this.newsletterRepository.findCampaigns(query);
  }

  async sendCampaign(dto: SendNewsletterCampaignDto) {
    if (!this.newsletterEmailService.isConfigured()) {
      throw new ServiceUnavailableException(
        'Email sending is unavailable. Configure SMTP settings first.',
      );
    }

    const subscribers =
      await this.newsletterRepository.findActiveSubscribers();

    if (subscribers.length === 0) {
      throw new BadRequestException(
        'No active subscribers found for this newsletter campaign.',
      );
    }

    let sentCount = 0;
    let failedCount = 0;
    const batchSize = 10;

    for (let index = 0; index < subscribers.length; index += batchSize) {
      const batch = subscribers.slice(index, index + batchSize);
      const results = await Promise.allSettled(
        batch.map(async (subscriber) => {
          await this.newsletterEmailService.send({
            to: subscriber.email,
            subject: dto.subject,
            message: dto.message,
          });
          await this.newsletterRepository.markEmailSent(subscriber.email);
        }),
      );

      for (const result of results) {
        if (result.status === 'fulfilled') {
          sentCount += 1;
        } else {
          failedCount += 1;
        }
      }
    }

    const status =
      subscribers.length > 0 && failedCount === 0
        ? 'sent'
        : sentCount > 0
          ? 'partial'
          : 'failed';

    const campaign = await this.newsletterRepository.createCampaign({
      subject: dto.subject,
      message: dto.message,
      recipientsCount: subscribers.length,
      sentCount,
      failedCount,
      status,
    });

    return {
      success: sentCount > 0 && failedCount === 0,
      campaign,
    };
  }

  async getCampaignSummary() {
    const activeSubscribers = await this.newsletterRepository.countActiveSubscribers();

    return {
      isEmailConfigured: this.newsletterEmailService.isConfigured(),
      activeSubscribers,
    };
  }
}
