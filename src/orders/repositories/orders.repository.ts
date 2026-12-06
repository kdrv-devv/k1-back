import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import {
  Order,
  OrderDocument,
  type OrderTelegramClaim,
} from '../schemas/order.schema';
import { PaginatedResponse } from '../../shared/interfaces/paginated-response.interface';
import { parseListQuery } from '../../shared/utils/pagination';
import { ORDER_STATUSES, type OrderStatus } from '../../shared/constants/order-status';

@Injectable()
export class OrdersRepository {
  constructor(
    @InjectModel(Order.name)
    private readonly orderModel: Model<OrderDocument>,
  ) {}

  async count(): Promise<number> {
    return this.orderModel.countDocuments().exec();
  }

  async create(order: Order): Promise<Order> {
    const saved = await new this.orderModel(order).save();
    return saved.toObject<Order>();
  }

  async findAll(
    query: ListOrdersQueryLike,
    userId?: string,
  ): Promise<PaginatedResponse<Order>> {
    const parsed = parseListQuery(query);
    const where: Record<string, unknown> = {};

    if (query.status) {
      where.status = query.status;
    }

    if (query.search) {
      where.$or = [
        { orderNumber: { $regex: query.search, $options: 'i' } },
        { 'customer.fullName': { $regex: query.search, $options: 'i' } },
        { 'customer.phone': { $regex: query.search, $options: 'i' } },
      ];
    }

    if (userId) {
      where['customer.userId'] = userId;
    }

    const [items, total] = await Promise.all([
      this.orderModel
        .find(where)
        .sort({ [parsed.sortBy]: parsed.sortOrder, createdAt: -1 })
        .skip(parsed.skip)
        .limit(parsed.limit)
        .lean<Order[]>()
        .exec(),
      this.orderModel.countDocuments(where).exec(),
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

  async findRecentPartnerOrder(phone: string, streamCode: string, since: Date): Promise<Order | null> {
    return this.orderModel.findOne({
      'customer.phone': phone,
      'partnerReferral.streamCode': streamCode,
      createdAt: { $gte: since },
    }).lean<Order>().exec();
  }

  async partnerEarnings(partnerId: string): Promise<{ totalOrders: number; deliveredOrders: number; earned: number; statusCounts: Record<OrderStatus, number> }> {
    const rows = await this.orderModel.aggregate<{ _id: OrderStatus; count: number; commission: number }>([
      { $match: { 'partnerReferral.partnerId': partnerId } },
      { $group: {
        _id: '$status',
        count: { $sum: 1 },
        commission: { $sum: '$partnerReferral.commissionAmount' },
      } },
    ]).exec();
    const statusCounts = Object.fromEntries(ORDER_STATUSES.map(status => [status, 0])) as Record<OrderStatus, number>;
    for (const row of rows) statusCounts[row._id] = row.count;
    return {
      totalOrders: rows.reduce((total, row) => total + row.count, 0),
      deliveredOrders: statusCounts.DELIVERED,
      earned: rows.find(row => row._id === 'DELIVERED')?.commission ?? 0,
      statusCounts,
    };
  }

  async partnerOrders(partnerId: string, limit = 100): Promise<Order[]> {
    return this.orderModel.find({ 'partnerReferral.partnerId': partnerId })
      .sort({ createdAt: -1 }).limit(limit).lean<Order[]>().exec();
  }

  async findById(id: string): Promise<Order | null> {
    return this.orderModel.findOne({ id }).lean<Order>().exec();
  }

  async findRecentForNotifications(limit: number): Promise<Order[]> {
    return this.orderModel
      .find({})
      .sort({ updatedAt: -1, createdAt: -1 })
      .limit(limit)
      .lean<Order[]>()
      .exec();
  }

  async findAllForOverview(): Promise<Order[]> {
    return this.orderModel
      .find({})
      .sort({ createdAt: -1 })
      .lean<Order[]>()
      .exec();
  }

  async updateStatus(
    id: string,
    status: Order['status'],
    changedByRole = 'admin',
  ): Promise<Order | null> {
    return this.orderModel
      .findOneAndUpdate(
        { id },
        {
          $set: { status },
          $push: {
            statusHistory: {
              status,
              changedAt: new Date(),
              changedByRole,
            },
          },
        },
        { returnDocument: 'after' },
      )
      .lean<Order>()
      .exec();
  }

  async markTelegramSent(id: string, telegramSent: boolean): Promise<Order | null> {
    return this.orderModel
      .findOneAndUpdate(
        { id },
        { $set: { telegramSent } },
        { returnDocument: 'after' },
      )
      .lean<Order>()
      .exec();
  }

  async claimTelegramContact(
    id: string,
    claim: OrderTelegramClaim,
  ): Promise<Order | null> {
    return this.orderModel
      .findOneAndUpdate(
        {
          id,
          $or: [{ telegramClaim: null }, { telegramClaim: { $exists: false } }],
        },
        {
          $set: {
            telegramClaim: claim,
          },
        },
        { returnDocument: 'after' },
      )
      .lean<Order>()
      .exec();
  }

  async markReviewSubmitted(
    orderId: string,
    productId: string,
    reviewedAt: Date,
  ): Promise<Order | null> {
    return this.orderModel
      .findOneAndUpdate(
        { id: orderId },
        {
          $set: {
            'items.$[item].reviewedAt': reviewedAt,
          },
        },
        {
          returnDocument: 'after',
          arrayFilters: [{ 'item.productId': productId }],
        },
      )
      .lean<Order>()
      .exec();
  }
}

type ListOrdersQueryLike = {
  page?: string;
  limit?: string;
  search?: string;
  status?: string;
  sortBy?: string;
  sortOrder?: string;
};
