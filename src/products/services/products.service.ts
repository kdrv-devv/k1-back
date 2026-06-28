import {
  ConflictException,
  Injectable,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { ProductsRepository } from '../repositories/products.repository';
import { CreateProductDto } from '../dto/create-product.dto';
import { UpdateProductDto } from '../dto/update-product.dto';
import { CreateProductReviewDto } from '../dto/create-product-review.dto';
import { ListProductsQueryDto } from '../dto/list-products.query';
import { DEFAULT_PRODUCTS } from '../../shared/constants/seed-data';
import { slugify } from '../../shared/utils/slugify';
import {
  ProductImageService,
  type UploadedImageFile,
  type ProductImageUploadResult,
} from './product-image.service';
import { OrdersRepository } from '../../orders/repositories/orders.repository';
import type { ProductReviewEntry } from '../schemas/product.schema';

@Injectable()
export class ProductsService implements OnModuleInit {
  constructor(
    private readonly productsRepository: ProductsRepository,
    private readonly productImageService: ProductImageService,
    private readonly ordersRepository: OrdersRepository,
  ) {}

  async onModuleInit(): Promise<void> {
    const seededProducts = DEFAULT_PRODUCTS.map((product) => ({
      ...product,
      images: [...product.images],
      specifications: { ...product.specifications } as unknown as Record<
        string,
        string
      >,
      reviews: product.reviews ? [...product.reviews] : [],
    }));

    await this.productsRepository.seed(seededProducts);

    for (const product of seededProducts) {
      const existing = await this.productsRepository.findBySlug(product.slug);
      if (
        existing &&
        (!existing.reviews || existing.reviews.length === 0) &&
        product.reviews &&
        product.reviews.length > 0
      ) {
        await this.productsRepository.update(existing.id, {
          reviews: product.reviews,
        });
      }
    }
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
      ...this.normalizeProductImages(dto.image, dto.images),
      specifications: dto.specifications ?? {},
      reviews: dto.reviews ?? [],
    });
  }

  async createReview(
    productId: string,
    userId: string,
    dto: CreateProductReviewDto,
  ) {
    const order = await this.ordersRepository.findById(dto.orderId);
    if (!order || order.customer.userId !== userId) {
      throw new NotFoundException('Order not found');
    }

    if (order.status !== 'DELIVERED') {
      throw new ConflictException('Order must be delivered before review');
    }

    const orderItem = order.items.find((item) => item.productId === productId);
    if (!orderItem) {
      throw new NotFoundException('Product not found in order');
    }

    if (orderItem.reviewedAt) {
      throw new ConflictException('Review already submitted');
    }

    const product = await this.productsRepository.findById(productId);
    if (!product) {
      throw new NotFoundException('Product not found');
    }

    const productReviews = product.reviews ?? [];
    const currentReviewCount = productReviews.length;
    const currentRating =
      currentReviewCount > 0
        ? productReviews.reduce((sum, review) => sum + review.rating, 0) /
          currentReviewCount
        : product.rating;

    const alreadyReviewed = productReviews.some(
      (review) =>
        review.orderId === dto.orderId &&
        review.userId === userId &&
        review.id.startsWith(productId),
    );
    if (alreadyReviewed) {
      throw new ConflictException('Review already submitted');
    }

    const nextReviewCount = currentReviewCount + 1;
    const nextRating = Number(
      (
        (currentRating * currentReviewCount + dto.rating) /
        nextReviewCount
      ).toFixed(1),
    );

    const review: ProductReviewEntry = {
      id: `${productId}-${dto.orderId}-${Date.now()}`,
      userId,
      orderId: dto.orderId,
      name: order.customer.fullName,
      rating: dto.rating,
      comment: dto.comment.trim(),
      createdAt: new Date(),
    };

    const updatedProduct = await this.productsRepository.addReview(
      productId,
      review,
      nextRating,
      nextReviewCount,
    );

    if (!updatedProduct) {
      throw new NotFoundException('Product not found');
    }

    await this.ordersRepository.markReviewSubmitted(
      order.id,
      productId,
      new Date(),
    );

    return updatedProduct;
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

    const normalizedDto: UpdateProductDto = { ...dto };
    if (dto.image || dto.images) {
      Object.assign(
        normalizedDto,
        this.normalizeProductImages(dto.image, dto.images),
      );
    }

    const product = await this.productsRepository.update(id, normalizedDto);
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

  private normalizeProductImages(
    image?: string,
    images?: string[],
  ): { image: string; images: string[] } {
    const candidates = [image, ...(images ?? [])]
      .filter((value): value is string => Boolean(value?.trim()))
      .map((value) => value.trim());
    const uniqueImages = Array.from(new Set(candidates));
    const mainImage = image?.trim() || uniqueImages[0] || '';

    return {
      image: mainImage,
      images: [
        mainImage,
        ...uniqueImages.filter((item) => item !== mainImage),
      ].filter(Boolean),
    };
  }
}
