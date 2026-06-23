import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Order, OrderDocument } from '../schemas/order.schema';
import { PaginatedResponse } from '../../shared/interfaces/paginated-response.interface';
import { parseListQuery } from '../../shared/utils/pagination';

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

  async findById(id: string): Promise<Order | null> {
    return this.orderModel.findOne({ id }).lean<Order>().exec();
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
        { new: true },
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
