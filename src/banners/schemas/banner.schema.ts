import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

@Schema({ timestamps: true })
export class Banner {
  @Prop({ required: true, unique: true, trim: true })
  id!: string;

  @Prop({ required: true, trim: true })
  title!: string;

  @Prop({ required: true, trim: true })
  subtitle!: string;

  @Prop({ required: true })
  image!: string;

  @Prop({ required: true, trim: true })
  link!: string;

  @Prop({ default: true })
  isActive!: boolean;

  @Prop({ default: 0 })
  position!: number;
}

export type BannerDocument = HydratedDocument<Banner>;
export const BannerSchema = SchemaFactory.createForClass(Banner);
