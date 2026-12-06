import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Product, ProductDocument } from '../schemas/product.schema';
import { CreateProductDto } from '../dto/create-product.dto';
import { UpdateProductDto } from '../dto/update-product.dto';
import type { ProductReviewEntry } from '../schemas/product.schema';
import { PaginatedResponse } from '../../shared/interfaces/paginated-response.interface';
import { parseListQuery } from '../../shared/utils/pagination';

const SEARCH_FIELDS = ['title', 'description', 'sku', 'brand'] as const;
const MAX_SEARCH_TERMS = 5;
const MAX_SEARCH_LENGTH = 120;

const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function normalizeProduct(product: Product): Product {
  const reviews = product.reviews ?? [];
  const reviewCount = reviews.length;
  const rating =
    reviewCount > 0
      ? Number(
          (
            reviews.reduce((sum, review) => sum + review.rating, 0) / reviewCount
          ).toFixed(1),
        )
      : product.rating;

  return {
    ...product,
    reviews,
    reviewCount,
    rating,
  };
}

function buildSearchFilter(search: string): Record<string, unknown> | null {
  const normalized = search.trim().replace(/\s+/g, ' ').slice(0, MAX_SEARCH_LENGTH);

  if (!normalized) {
    return null;
  }

  const terms = normalized.split(' ').filter(Boolean).slice(0, MAX_SEARCH_TERMS);

  if (!terms.length) {
    return null;
  }

  return {
    $and: terms.map((term) => ({
      $or: SEARCH_FIELDS.map((field) => ({
        [field]: { $regex: escapeRegExp(term), $options: 'i' },
      })),
    })),
  };
}

@Injectable()
export class ProductsRepository {
  constructor(
    @InjectModel(Product.name)
    private readonly productModel: Model<ProductDocument>,
  ) {}

  async count(): Promise<number> {
    return this.productModel.countDocuments().exec();
  }

  async create(dto: CreateProductDto): Promise<Product> {
    const created = new this.productModel({
      ...dto,
      images: dto.images ?? [],
      specifications: dto.specifications ?? {},
      rating: dto.rating ?? 0,
      reviewCount: dto.reviewCount ?? 0,
      status: dto.status ?? 'ACTIVE',
      isAvailable: dto.isAvailable ?? true,
    });
    const saved = await created.save();
    return normalizeProduct(saved.toObject<Product>());
  }

  async findAll(
    query: ListProductsQueryDtoLike,
  ): Promise<PaginatedResponse<Product>> {
    const parsed = parseListQuery(query);
    const where: Record<string, unknown> = {};

    const searchFilter = query.search ? buildSearchFilter(query.search) : null;
    if (searchFilter) {
      Object.assign(where, searchFilter);
    }

    if (query.categoryId) {
      where.categoryId = query.categoryId;
    }

    if (query.status) {
      where.status = query.status;
    }

    const minPrice = query.minPrice ? Number(query.minPrice) : undefined;
    const maxPrice = query.maxPrice ? Number(query.maxPrice) : undefined;
    if (minPrice !== undefined || maxPrice !== undefined) {
      where.price = {};
      if (minPrice !== undefined) {
        (where.price as Record<string, number>).$gte = minPrice;
      }
      if (maxPrice !== undefined) {
        (where.price as Record<string, number>).$lte = maxPrice;
      }
    }

    const [items, total] = await Promise.all([
      this.productModel
        .find(where)
        .sort({ [parsed.sortBy]: parsed.sortOrder, createdAt: -1 })
        .skip(parsed.skip)
        .limit(parsed.limit)
        .lean<Product[]>()
        .exec(),
      this.productModel.countDocuments(where).exec(),
    ]);

    return {
      data: items.map(normalizeProduct),
      meta: {
        page: parsed.page,
        limit: parsed.limit,
        total,
        totalPages: Math.max(Math.ceil(total / parsed.limit), 1),
      },
    };
  }

  async findPublic(query: ListProductsQueryDtoLike) {
    return this.findAll({ ...query, status: 'ACTIVE' });
  }

  async findById(id: string): Promise<Product | null> {
    const product = await this.productModel.findOne({ id }).lean<Product>().exec();
    return product ? normalizeProduct(product) : null;
  }

  async findBySlug(slug: string): Promise<Product | null> {
    const product = await this.productModel.findOne({ slug }).lean<Product>().exec();
    return product ? normalizeProduct(product) : null;
  }

  async addReview(
    id: string,
    review: ProductReviewEntry,
    rating: number,
    reviewCount: number,
  ): Promise<Product | null> {
    const product = await this.productModel
      .findOneAndUpdate(
        { id },
        {
          $push: { reviews: review },
          $set: {
            rating,
            reviewCount,
          },
        },
        { returnDocument: 'after' },
      )
      .lean<Product>()
      .exec();
    return product ? normalizeProduct(product) : null;
  }

  async update(id: string, dto: UpdateProductDto): Promise<Product | null> {
    const { partnerCommission: _ignored, ...safeUpdate } = dto as UpdateProductDto & {
      partnerCommission?: unknown;
    };
    void _ignored;
    const product = await this.productModel
      .findOneAndUpdate({ id }, safeUpdate, { returnDocument: 'after' })
      .lean<Product>()
      .exec();
    return product ? normalizeProduct(product) : null;
  }

  async updatePartnerCommission(id: string, amount: number): Promise<Product | null> {
    return this.productModel.findOneAndUpdate(
      { id },
      { $set: { partnerCommission: amount } },
      { returnDocument: 'after' },
    ).lean<Product>().exec();
  }

  async delete(id: string): Promise<void> {
    await this.productModel.deleteOne({ id }).exec();
  }

  async seed(items: Product[]): Promise<void> {
    const existingCount = await this.count();
    if (existingCount > 0) {
      return;
    }

    await this.productModel.insertMany(items);
  }

  async findRelated(
    categoryId: string,
    productId: string,
    limit = 4,
  ): Promise<Product[]> {
    const products = await this.productModel
      .find({ categoryId, id: { $ne: productId }, status: 'ACTIVE' })
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean<Product[]>()
      .exec();

    return products.map(normalizeProduct);
  }
}

type ListProductsQueryDtoLike = {
  page?: string;
  limit?: string;
  search?: string;
  categoryId?: string;
  minPrice?: string;
  maxPrice?: string;
  status?: string;
  sortBy?: string;
  sortOrder?: string;
};
