import {
  ConflictException,
  Injectable,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { ProductsRepository } from '../repositories/products.repository';
import { CreateProductDto } from '../dto/create-product.dto';
import { UpdateProductDto } from '../dto/update-product.dto';
import { ListProductsQueryDto } from '../dto/list-products.query';
import { DEFAULT_PRODUCTS } from '../../shared/constants/seed-data';
import { slugify } from '../../shared/utils/slugify';
import {
  ProductImageService,
  type UploadedImageFile,
  type ProductImageUploadResult,
} from './product-image.service';

@Injectable()
export class ProductsService implements OnModuleInit {
  constructor(
    private readonly productsRepository: ProductsRepository,
    private readonly productImageService: ProductImageService,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.productsRepository.seed(
      DEFAULT_PRODUCTS.map((product) => ({
        ...product,
        images: [...product.images],
        specifications: { ...product.specifications } as unknown as Record<
          string,
          string
        >,
      })),
    );
  }

  async create(dto: CreateProductDto) {
    const slug = dto.slug ?? slugify(dto.title);
    const existing = await this.productsRepository.findBySlug(slug);
    if (existing) {
      throw new ConflictException('Product slug already exists');
    }

    return this.productsRepository.create({
      ...dto,
      id: dto.id ?? slugify(dto.title),
      slug,
      rating: dto.rating ?? 0,
      reviewCount: dto.reviewCount ?? 0,
      status: dto.status ?? 'ACTIVE',
      isAvailable: dto.isAvailable ?? true,
      images: dto.images ?? [dto.image],
      specifications: dto.specifications ?? {},
    });
  }

  async findAll(query: ListProductsQueryDto) {
    return this.productsRepository.findAll(query);
  }

  async uploadImage(file?: UploadedImageFile): Promise<ProductImageUploadResult> {
    return this.productImageService.upload(file);
  }

  async findPublic(query: ListProductsQueryDto) {
    return this.productsRepository.findPublic(query);
  }

  async findOne(id: string) {
    const product = await this.productsRepository.findById(id);
    if (!product) {
      throw new NotFoundException('Product not found');
    }

    return product;
  }

  async findBySlug(slug: string) {
    const product = await this.productsRepository.findBySlug(slug);
    if (!product) {
      throw new NotFoundException('Product not found');
    }

    return product;
  }

  async related(slug: string) {
    const product = await this.productsRepository.findBySlug(slug);
    if (!product) {
      throw new NotFoundException('Product not found');
    }

    return this.productsRepository.findRelated(product.categoryId, product.id);
  }

  async update(id: string, dto: UpdateProductDto) {
    if (dto.slug) {
      const existing = await this.productsRepository.findBySlug(dto.slug);
      if (existing && existing.id !== id) {
        throw new ConflictException('Product slug already exists');
      }
    }

    const product = await this.productsRepository.update(id, dto);
    if (!product) {
      throw new NotFoundException('Product not found');
    }

    return product;
  }

  async remove(id: string) {
    await this.findOne(id);
    await this.productsRepository.delete(id);
    return { success: true };
  }
}
