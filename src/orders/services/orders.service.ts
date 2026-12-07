import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PartnerWithdrawalsRepository } from '../repositories/partner-withdrawals.repository';
import { RequestPartnerWithdrawalDto } from '../dto/request-partner-withdrawal.dto';
import { randomUUID } from 'crypto';
import { ProductsRepository } from '../../products/repositories/products.repository';
import { PartnerStreamsRepository } from '../../partners/repositories/partner-streams.repository';
import { CreatePartnerOrderDto } from '../dto/create-partner-order.dto';
import { PARTNER_CABINET_ROLES } from '../../shared/constants/user-roles';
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
    private readonly productsRepository: ProductsRepository,
    private readonly partnerStreamsRepository: PartnerStreamsRepository,
    private readonly withdrawals: PartnerWithdrawalsRepository,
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

  async partnerCheckout(dto: CreatePartnerOrderDto): Promise<{ orderNumber: string }> {
    const stream = await this.partnerStreamsRepository.findByCode(dto.streamCode);
    if (!stream) throw new NotFoundException('Stream not found');
    if (stream.productId !== dto.productId) {
      throw new BadRequestException('Stream does not match product');
    }
    const [partner, product] = await Promise.all([
      this.usersRepository.findById(stream.partnerId),
      this.productsRepository.findById(stream.productId),
    ]);
    if (!partner || !PARTNER_CABINET_ROLES.includes(partner.role) || partner.isBlocked || !product || product.status !== 'ACTIVE' || !product.isAvailable) {
      throw new NotFoundException('Stream not found');
    }
    if (!product.partnerCommission) throw new BadRequestException('Partner commission is not configured');
    const phone = dto.phone.replace(/^\+/, '');
    const recent = await this.ordersRepository.findRecentPartnerOrder(phone, stream.code, new Date(Date.now() - 60_000));
    if (recent) throw new ConflictException('Please wait before placing another order');
    const orderNumber = `ORD-${Date.now()}-${randomUUID().slice(0, 6).toUpperCase()}`;
    const order = await this.ordersRepository.create({
      id: orderNumber.toLowerCase(),
      orderNumber,
      customer: { userId: `guest:${phone}`, fullName: dto.fullName.trim(), phone },
      items: [{ productId: product.id, title: product.title, slug: product.slug, image: product.image, price: product.price, quantity: 1, totalPrice: product.price }],
      totalAmount: product.price,
      status: 'NEW',
      deliveryInfo: { city: dto.region.trim(), address: dto.address?.trim() },
      partnerReferral: { partnerId: partner.id, streamCode: stream.code, commissionAmount: product.partnerCommission },
      telegramSent: false,
      statusHistory: [{ status: 'NEW', changedAt: new Date(), changedByRole: 'system' }],
    });
    const telegramSent = await this.telegramService.sendOrderNotification(order);
    await this.ordersRepository.markTelegramSent(order.id, telegramSent);
    return { orderNumber };
  }

  async partnerOverview(partnerId: string) {
    const [summary, orders, reserved] = await Promise.all([
      this.ordersRepository.partnerEarnings(partnerId),
      this.ordersRepository.partnerOrders(partnerId, 20),
      this.withdrawals.reservedAmount(partnerId),
    ]);
    return {
      ...summary,
      balance: summary.earned - reserved,
      orders: orders.map((order) => ({
        id: order.id, orderNumber: order.orderNumber, status: order.status,
        productTitle: order.items[0]?.title ?? '',
        commissionAmount: order.partnerReferral?.commissionAmount ?? 0,
      })),
    };
  }

  async requestPartnerWithdrawal(partnerId: string, dto: RequestPartnerWithdrawalDto) {
    const overview = await this.partnerOverview(partnerId);
    if (dto.amount > overview.balance) throw new BadRequestException('Insufficient balance');
    try {
      return await this.withdrawals.create({
        id: randomUUID(), partnerId, amount: dto.amount,
        cardNumber: dto.cardNumber, status: 'PENDING',
      });
    } catch (error) {
      if (error instanceof Error && 'code' in error && error.code === 11000) {
        throw new ConflictException('A withdrawal request is already pending');
      }
      throw error;
    }
  }

  myPartnerWithdrawals(partnerId: string) { return this.withdrawals.findMine(partnerId); }
  pendingPartnerWithdrawals() { return this.withdrawals.findPending(); }

  async decidePartnerWithdrawal(id: string, status: 'APPROVED' | 'REJECTED', actorId: string) {
    const pending = await this.withdrawals.findPendingById(id);
    if (!pending) throw new NotFoundException('Pending withdrawal not found');
    if (status === 'APPROVED') {
      const [earnings, approved] = await Promise.all([
        this.ordersRepository.partnerEarnings(pending.partnerId),
        this.withdrawals.approvedAmount(pending.partnerId),
      ]);
      if (earnings.earned - approved < pending.amount) {
        throw new BadRequestException('Partner balance is no longer sufficient');
      }
    }
    const result = await this.withdrawals.decide(id, status, actorId);
    if (!result) throw new NotFoundException('Pending withdrawal not found');
    return result;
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
