import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Product, ProductDocument } from '../schemas/product.schema';
import { CreateProductDto } from '../dto/create-product.dto';
import { UpdateProductDto } from '../dto/update-product.dto';
import { PaginatedResponse } from '../../shared/interfaces/paginated-response.interface';
import { parseListQuery } from '../../shared/utils/pagination';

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
    return saved.toObject<Product>();
  }

  async findAll(
    query: ListProductsQueryDtoLike,
  ): Promise<PaginatedResponse<Product>> {
    const parsed = parseListQuery(query);
    const where: Record<string, unknown> = {};

    if (query.search) {
      where.$or = [
        { title: { $regex: query.search, $options: 'i' } },
        { description: { $regex: query.search, $options: 'i' } },
        { sku: { $regex: query.search, $options: 'i' } },
      ];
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
      data: items,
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
    return this.productModel.findOne({ id }).lean<Product>().exec();
  }

  async findBySlug(slug: string): Promise<Product | null> {
    return this.productModel.findOne({ slug }).lean<Product>().exec();
  }

  async update(id: string, dto: UpdateProductDto): Promise<Product | null> {
    return this.productModel
      .findOneAndUpdate({ id }, dto, { new: true })
      .lean<Product>()
      .exec();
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
    return this.productModel
      .find({ categoryId, id: { $ne: productId }, status: 'ACTIVE' })
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean<Product[]>()
      .exec();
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
