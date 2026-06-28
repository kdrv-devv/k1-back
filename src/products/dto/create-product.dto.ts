import type { ProductReviewEntry } from '../schemas/product.schema';

export class CreateProductDto {
  id?: string;
  title!: string;
  slug?: string;
  price!: number;
  oldPrice?: number;
  discount?: number;
  image!: string;
  images?: string[];
  rating?: number;
  reviewCount?: number;
  description!: string;
  specifications?: Record<string, string>;
  reviews?: ProductReviewEntry[];
  categoryId!: string;
  brand!: string;
  sku!: string;
  status?: string;
  isAvailable?: boolean;
}
