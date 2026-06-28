import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Banner, BannerDocument } from '../schemas/banner.schema';
import { CreateBannerDto } from '../dto/create-banner.dto';
import { UpdateBannerDto } from '../dto/update-banner.dto';
import { PaginatedResponse } from '../../shared/interfaces/paginated-response.interface';
import { parseListQuery } from '../../shared/utils/pagination';

@Injectable()
export class BannersRepository {
  constructor(
    @InjectModel(Banner.name)
    private readonly bannerModel: Model<BannerDocument>,
  ) {}

  async count(): Promise<number> {
    return this.bannerModel.countDocuments().exec();
  }

  async create(dto: CreateBannerDto): Promise<Banner> {
    const saved = await new this.bannerModel({
      ...dto,
      isActive: dto.isActive ?? true,
      position: dto.position ?? 0,
    }).save();
    return saved.toObject<Banner>();
  }

  async findAll(
    query: ListBannersQueryLike,
    isActive?: boolean,
  ): Promise<PaginatedResponse<Banner>> {
    const parsed = parseListQuery(query);
    const where: Record<string, unknown> = {};

    if (typeof isActive === 'boolean') {
      where.isActive = isActive;
    }

    const [items, total] = await Promise.all([
      this.bannerModel
        .find(where)
        .sort({ position: 1, [parsed.sortBy]: parsed.sortOrder })
        .skip(parsed.skip)
        .limit(parsed.limit)
        .lean<Banner[]>()
        .exec(),
      this.bannerModel.countDocuments(where).exec(),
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

  async findActive(): Promise<Banner[]> {
    return this.bannerModel
      .find({ isActive: true })
      .sort({ position: 1 })
      .lean<Banner[]>()
      .exec();
  }

  async findById(id: string): Promise<Banner | null> {
    return this.bannerModel.findOne({ id }).lean<Banner>().exec();
  }

  async update(id: string, dto: UpdateBannerDto): Promise<Banner | null> {
    return this.bannerModel
      .findOneAndUpdate({ id }, dto, { returnDocument: 'after' })
      .lean<Banner>()
      .exec();
  }

  async delete(id: string): Promise<void> {
    await this.bannerModel.deleteOne({ id }).exec();
  }

  async seed(items: Banner[]): Promise<void> {
    const existingCount = await this.count();
    if (existingCount > 0) {
      return;
    }

    await this.bannerModel.insertMany(items);
  }
}

type ListBannersQueryLike = {
  page?: string;
  limit?: string;
  sortBy?: string;
  sortOrder?: string;
};
