import { Injectable, NotFoundException } from '@nestjs/common';
import { OrdersRepository } from '../repositories/orders.repository';
import { CreateOrderDto } from '../dto/create-order.dto';
import { UpdateOrderStatusDto } from '../dto/update-order-status.dto';
import { ListOrdersQueryDto } from '../dto/list-orders.query';
import { UsersRepository } from '../../users/repositories/users.repository';
import { CartRepository } from '../../cart/repositories/cart.repository';
import { TelegramService } from '../../telegram/services/telegram.service';
import { Order } from '../schemas/order.schema';

@Injectable()
export class OrdersService {
  constructor(
    private readonly ordersRepository: OrdersRepository,
    private readonly usersRepository: UsersRepository,
    private readonly cartRepository: CartRepository,
    private readonly telegramService: TelegramService,
  ) {}

  async checkout(userId: string, dto: CreateOrderDto): Promise<Order> {
    const user = await this.usersRepository.findById(userId);
    if (!user) {
      throw new NotFoundException('User not found');
    }

    const cart = await this.cartRepository.getCart(userId);
    const requestItems = dto.items?.map((item) => ({
      ...item,
      totalPrice: item.price * item.quantity,
    }));
    const cartItems = cart.items.map((item) => ({
      productId: item.productId,
      title: item.title,
      slug: item.slug,
      image: item.image,
      price: item.price,
      quantity: item.quantity,
      totalPrice: item.totalPrice,
    }));
    const items = requestItems ?? cartItems;
    if (items.length === 0) {
      throw new NotFoundException('Cart is empty');
    }

    const totalAmount = items.reduce((sum, item) => sum + item.totalPrice, 0);
    const orderNumber = `ORD-${Date.now()}`;

    const order = await this.ordersRepository.create({
      id: orderNumber.toLowerCase(),
      orderNumber,
      customer: {
        userId: user.id,
        fullName: user.fullName,
        phone: user.phone,
      },
      items,
      totalAmount,
      status: 'NEW',
      deliveryInfo: dto.deliveryInfo ?? {},
      telegramSent: false,
      statusHistory: [
        {
          status: 'NEW',
          changedAt: new Date(),
          changedByRole: 'system',
        },
      ],
    });

    const telegramSent =
      await this.telegramService.sendOrderNotification(order);
    await this.ordersRepository.markTelegramSent(order.id, telegramSent);
    await this.cartRepository.clear(userId);

    return {
      ...order,
      telegramSent,
    };
  }

  findAll(query: ListOrdersQueryDto) {
    return this.ordersRepository.findAll(query);
  }

  findMine(userId: string, query: ListOrdersQueryDto) {
    return this.ordersRepository.findAll(query, userId);
  }

  async findOne(id: string) {
    const order = await this.ordersRepository.findById(id);
    if (!order) {
      throw new NotFoundException('Order not found');
    }

    return order;
  }

  async updateStatus(
    id: string,
    dto: UpdateOrderStatusDto,
    changedByRole = 'admin',
  ) {
    const order = await this.ordersRepository.updateStatus(
      id,
      dto.status,
      changedByRole,
    );
    if (!order) {
      throw new NotFoundException('Order not found');
    }

    return order;
  }
}
