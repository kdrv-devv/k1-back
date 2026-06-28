import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Category, CategoryDocument } from '../schemas/category.schema';
import { CreateCategoryDto } from '../dto/create-category.dto';
import { UpdateCategoryDto } from '../dto/update-category.dto';
import { parseListQuery } from '../../shared/utils/pagination';
import { PaginatedResponse } from '../../shared/interfaces/paginated-response.interface';

export interface CategoryListFilters {
  search?: string;
  isActive?: boolean;
}

@Injectable()
export class CategoriesRepository {
  constructor(
    @InjectModel(Category.name)
    private readonly categoryModel: Model<CategoryDocument>,
  ) {}

  async count(): Promise<number> {
    return this.categoryModel.countDocuments().exec();
  }

  async create(dto: CreateCategoryDto): Promise<Category> {
    const created = new this.categoryModel(dto);
    const saved = await created.save();
    return saved.toObject<Category>();
  }

  async findAll(
    query: ListCategoriesQueryDtoLike,
    filters: CategoryListFilters = {},
  ): Promise<PaginatedResponse<Category>> {
    const parsed = parseListQuery(query);
    const where: Record<string, unknown> = {};

    if (filters.search) {
      where.name = { $regex: filters.search, $options: 'i' };
    }

    if (typeof filters.isActive === 'boolean') {
      where.isActive = filters.isActive;
    }

    const [items, total] = await Promise.all([
      this.categoryModel
        .find(where)
        .sort({ [parsed.sortBy]: parsed.sortOrder, sortOrder: 1, name: 1 })
        .skip(parsed.skip)
        .limit(parsed.limit)
        .lean<Category[]>()
        .exec(),
      this.categoryModel.countDocuments(where).exec(),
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

  async findActive(): Promise<Category[]> {
    return this.categoryModel
      .find({ isActive: true })
      .sort({ sortOrder: 1, name: 1 })
      .lean<Category[]>()
      .exec();
  }

  async findById(id: string): Promise<Category | null> {
    return this.categoryModel.findOne({ id }).lean<Category>().exec();
  }

  async findBySlug(slug: string): Promise<Category | null> {
    return this.categoryModel.findOne({ slug }).lean<Category>().exec();
  }

  async update(id: string, dto: UpdateCategoryDto): Promise<Category | null> {
    return this.categoryModel
      .findOneAndUpdate({ id }, dto, { returnDocument: 'after' })
      .lean<Category>()
      .exec();
  }

  async delete(id: string): Promise<void> {
    await this.categoryModel.deleteOne({ id }).exec();
  }

  async seed(
    items: Array<
      Required<Pick<Category, 'id' | 'name' | 'slug'>> & Partial<Category>
    >,
  ): Promise<void> {
    const existingCount = await this.count();
    if (existingCount > 0) {
      return;
    }

    await this.categoryModel.insertMany(items);
  }
}

type ListCategoriesQueryDtoLike = {
  page?: string;
  limit?: string;
  sortBy?: string;
  sortOrder?: string;
};
