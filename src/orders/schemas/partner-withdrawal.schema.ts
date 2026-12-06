import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';

export type WithdrawalStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

@Schema({ timestamps: true })
export class PartnerWithdrawal {
  @Prop({ required: true, unique: true })
  id!: string;

  @Prop({ required: true })
  partnerId!: string;

  @Prop({ required: true, min: 1 })
  amount!: number;

  @Prop({ required: true, trim: true })
  cardNumber!: string;

  @Prop({ required: true, enum: ['PENDING', 'APPROVED', 'REJECTED'], default: 'PENDING' })
  status!: WithdrawalStatus;

  @Prop()
  decidedBy?: string;

  @Prop()
  decidedAt?: Date;
}

export type PartnerWithdrawalDocument = HydratedDocument<PartnerWithdrawal>;
export const PartnerWithdrawalSchema = SchemaFactory.createForClass(PartnerWithdrawal);
PartnerWithdrawalSchema.index({ partnerId: 1 }, { unique: true, partialFilterExpression: { status: 'PENDING' } });
PartnerWithdrawalSchema.index({ partnerId: 1, createdAt: -1 });
