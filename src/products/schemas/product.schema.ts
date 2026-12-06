import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

@Schema({ _id: false })
export class ProductReviewEntry {
  @Prop({ required: true, trim: true })
  id!: string;

  @Prop({ trim: true })
  userId?: string;

  @Prop({ trim: true })
  orderId?: string;

  @Prop({ required: true, trim: true })
  name!: string;

  @Prop({ required: true, min: 1, max: 5 })
  rating!: number;

  @Prop({ required: true, trim: true })
  comment!: string;

  @Prop({ required: true, default: Date.now })
  createdAt!: Date;
}

export const ProductReviewEntrySchema = SchemaFactory.createForClass(ProductReviewEntry);

@Schema({ timestamps: true })
export class Product {
  @Prop({ required: true, unique: true, trim: true })
  id!: string;

  @Prop({ required: true, trim: true })
  title!: string;

  @Prop({ required: true, unique: true, trim: true })
  slug!: string;

  @Prop({ required: true })
  price!: number;

  @Prop({ default: 0, min: 0 })
  partnerCommission?: number;

  @Prop()
  oldPrice?: number;

  @Prop()
  discount?: number;

  @Prop({ required: true })
  image!: string;

  @Prop({ type: [String], default: [] })
  images!: string[];

  @Prop({ default: 0 })
  rating!: number;

  @Prop({ default: 0 })
  reviewCount!: number;

  @Prop({ required: true })
  description!: string;

  @Prop({ type: Object, default: {} })
  specifications!: Record<string, string>;

  @Prop({ type: [ProductReviewEntrySchema], default: [] })
  reviews!: ProductReviewEntry[];

  @Prop({ required: true, trim: true })
  categoryId!: string;

  @Prop({ required: true, trim: true })
  brand!: string;

  @Prop({ required: true, trim: true })
  sku!: string;

  @Prop({ required: true, trim: true, default: 'ACTIVE' })
  status!: string;

  @Prop({ default: true })
  isAvailable!: boolean;
}

export type ProductDocument = HydratedDocument<Product>;
export const ProductSchema = SchemaFactory.createForClass(Product);
