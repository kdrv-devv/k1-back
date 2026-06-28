import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { PaginatedResponse } from '../../shared/interfaces/paginated-response.interface';
import { parseListQuery } from '../../shared/utils/pagination';
import {
  NewsletterSubscriber,
  NewsletterSubscriberDocument,
} from '../schemas/newsletter-subscriber.schema';
import {
  NewsletterCampaign,
  NewsletterCampaignDocument,
  type NewsletterCampaignStatus,
} from '../schemas/newsletter-campaign.schema';

type ListSubscribersQuery = {
  page?: string;
  limit?: string;
  search?: string;
  sortBy?: string;
  sortOrder?: string;
};

@Injectable()
export class NewsletterRepository {
  constructor(
    @InjectModel(NewsletterSubscriber.name)
    private readonly subscriberModel: Model<NewsletterSubscriberDocument>,
    @InjectModel(NewsletterCampaign.name)
    private readonly campaignModel: Model<NewsletterCampaignDocument>,
  ) {}

  async subscribe(email: string): Promise<NewsletterSubscriber> {
    return this.subscriberModel
      .findOneAndUpdate(
        { email },
        { $set: { email, status: 'active' } },
        { upsert: true, returnDocument: 'after' },
      )
      .lean<NewsletterSubscriber>()
      .exec();
  }

  async findActiveSubscribers(): Promise<NewsletterSubscriber[]> {
    return this.subscriberModel
      .find({ status: 'active' })
      .sort({ createdAt: -1 })
      .lean<NewsletterSubscriber[]>()
      .exec();
  }

  async findAllSubscribers(
    query: ListSubscribersQuery,
  ): Promise<PaginatedResponse<NewsletterSubscriber>> {
    const parsed = parseListQuery(query);
    const where: Record<string, unknown> = {};

    if (query.search) {
      where.email = { $regex: query.search, $options: 'i' };
    }

    const [items, total] = await Promise.all([
      this.subscriberModel
        .find(where)
        .sort({ [parsed.sortBy]: parsed.sortOrder, createdAt: -1 })
        .skip(parsed.skip)
        .limit(parsed.limit)
        .lean<NewsletterSubscriber[]>()
        .exec(),
      this.subscriberModel.countDocuments(where).exec(),
    ]);

    return {
      data: items,
      meta: {
        page: parsed.page,
        limit: parsed.limit,
        total,
        totalPages: Math.max(Math.ceil(total / parsed.limit), 1),
      },
    };
  }

  async countActiveSubscribers(): Promise<number> {
    return this.subscriberModel.countDocuments({ status: 'active' }).exec();
  }

  async findCampaigns(
    query: ListSubscribersQuery,
  ): Promise<PaginatedResponse<NewsletterCampaign>> {
    const parsed = parseListQuery(query);

    const [items, total] = await Promise.all([
      this.campaignModel
        .find()
        .sort({ createdAt: -1, _id: -1 })
        .skip(parsed.skip)
        .limit(parsed.limit)
        .lean<NewsletterCampaign[]>()
        .exec(),
      this.campaignModel.countDocuments().exec(),
    ]);

    return {
      data: items,
      meta: {
        page: parsed.page,
        limit: parsed.limit,
        total,
        totalPages: Math.max(Math.ceil(total / parsed.limit), 1),
      },
    };
  }

  async markEmailSent(email: string): Promise<void> {
    await this.subscriberModel
      .updateOne({ email }, { $set: { lastEmailSentAt: new Date() } })
      .exec();
  }

  async createCampaign(payload: {
    subject: string;
    message: string;
    recipientsCount: number;
    sentCount: number;
    failedCount: number;
    status: NewsletterCampaignStatus;
  }): Promise<NewsletterCampaign> {
    const created = new this.campaignModel(payload);
    const saved = await created.save();
    return saved.toObject<NewsletterCampaign>();
  }
}
