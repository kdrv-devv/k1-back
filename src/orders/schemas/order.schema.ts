import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';
import { ORDER_STATUSES } from '../../shared/constants/order-status';
import type { OrderStatus } from '../../shared/constants/order-status';

@Schema({ _id: false })
export class OrderItem {
  @Prop({ required: true })
  productId!: string;

  @Prop({ required: true })
  title!: string;

  @Prop({ required: true })
  slug!: string;

  @Prop({ required: true })
  image!: string;

  @Prop({ required: true })
  price!: number;

  @Prop({ required: true })
  quantity!: number;

  @Prop({ required: true })
  totalPrice!: number;

  @Prop({ type: Date, default: null })
  reviewedAt?: Date | null;
}

@Schema({ _id: false })
export class OrderCustomer {
  @Prop({ required: true })
  userId!: string;

  @Prop({ required: true })
  fullName!: string;

  @Prop({ required: true })
  phone!: string;
}

@Schema({ _id: false })
export class OrderPartnerReferral {
  @Prop({ required: true, index: true })
  partnerId!: string;

  @Prop({ required: true })
  streamCode!: string;

  @Prop({ required: true, min: 0 })
  commissionAmount!: number;
}

@Schema({ _id: false })
export class OrderDeliveryInfo {
  @Prop()
  address?: string;

  @Prop()
  city?: string;

  @Prop()
  note?: string;
}

@Schema({ _id: false })
export class OrderStatusHistoryItem {
  @Prop({ required: true })
  status!: OrderStatus;

  @Prop({ required: true })
  changedAt!: Date;

  @Prop({ default: 'system' })
  changedByRole!: string;
}

@Schema({ _id: false })
export class OrderTelegramClaim {
  @Prop({ required: true })
  adminUserId!: string;

  @Prop({ required: true })
  adminFullName!: string;

  @Prop({ required: true })
  adminPhone!: string;

  @Prop({ required: true })
  adminRole!: string;

  @Prop({ required: true })
  telegramChatId!: string;

  @Prop({ required: true })
  telegramUserId!: string;

  @Prop({ default: '' })
  telegramUsername?: string;

  @Prop({ required: true })
  claimedAt!: Date;
}

@Schema({ timestamps: true })
export class Order {
  @Prop({ required: true, unique: true })
  id!: string;

  @Prop({ required: true, unique: true })
  orderNumber!: string;

  @Prop({ type: OrderCustomer, required: true })
  customer!: OrderCustomer;

  @Prop({ type: [OrderItem], default: [] })
  items!: OrderItem[];

  @Prop({ required: true })
  totalAmount!: number;

  @Prop({ enum: ORDER_STATUSES, default: 'NEW' })
  status!: OrderStatus;

  @Prop({ type: OrderDeliveryInfo, default: {} })
  deliveryInfo!: OrderDeliveryInfo;

  @Prop({ type: OrderPartnerReferral, default: null })
  partnerReferral?: OrderPartnerReferral | null;

  @Prop({ default: false })
  telegramSent!: boolean;

  @Prop({ type: [OrderStatusHistoryItem], default: [] })
  statusHistory!: OrderStatusHistoryItem[];

  @Prop({ type: OrderTelegramClaim, default: null })
  telegramClaim?: OrderTelegramClaim | null;
}

export type OrderDocument = HydratedDocument<Order>;
export const OrderItemSchema = SchemaFactory.createForClass(OrderItem);
export const OrderCustomerSchema = SchemaFactory.createForClass(OrderCustomer);
export const OrderDeliveryInfoSchema =
  SchemaFactory.createForClass(OrderDeliveryInfo);
export const OrderStatusHistoryItemSchema = SchemaFactory.createForClass(
  OrderStatusHistoryItem,
);
export const OrderTelegramClaimSchema =
  SchemaFactory.createForClass(OrderTelegramClaim);
export const OrderSchema = SchemaFactory.createForClass(Order);
