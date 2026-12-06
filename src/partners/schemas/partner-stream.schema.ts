import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';

@Schema({ timestamps: true })
export class PartnerStream {
  @Prop({ required: true, unique: true, trim: true })
  code!: string;

  @Prop({ required: true, index: true })
  partnerId!: string;

  @Prop({ required: true, index: true })
  productId!: string;

  @Prop({ required: true, trim: true })
  name!: string;

  @Prop({ default: true })
  isActive!: boolean;
}

export type PartnerStreamDocument = HydratedDocument<PartnerStream>;
export const PartnerStreamSchema = SchemaFactory.createForClass(PartnerStream);
