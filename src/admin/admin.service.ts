import { Injectable } from '@nestjs/common';
import { CategoriesRepository } from '../categories/repositories/categories.repository';
import { BannersRepository } from '../banners/repositories/banners.repository';
import { ProductsRepository } from '../products/repositories/products.repository';
import { OrdersRepository } from '../orders/repositories/orders.repository';
import { UsersRepository } from '../users/repositories/users.repository';
import { TelegramRepository } from '../telegram/repositories/telegram.repository';
import type { Order } from '../orders/schemas/order.schema';
import type { OrderStatus } from '../shared/constants/order-status';
import type {
  AdminNotification,
  AdminNotificationSeverity,
  AdminNotificationsResponse,
  AdminOverview,
  RevenuePoint,
} from './admin.types';

type Period = 'daily' | 'weekly' | 'monthly';

@Injectable()
export class AdminService {
  constructor(
    private readonly usersRepository: UsersRepository,
    private readonly productsRepository: ProductsRepository,
    private readonly ordersRepository: OrdersRepository,
    private readonly categoriesRepository: CategoriesRepository,
    private readonly bannersRepository: BannersRepository,
    private readonly telegramRepository: TelegramRepository,
  ) {}

  async overview(): Promise<AdminOverview> {
    const [
      usersCount,
      productsCount,
      categoriesCount,
      bannersCount,
      orders,
      telegramLinkedAdmins,
    ] =
      await Promise.all([
        this.usersRepository.count(),
        this.productsRepository.count(),
        this.categoriesRepository.count(),
        this.bannersRepository.count(),
        this.ordersRepository.findAllForOverview(),
        this.telegramRepository.countActiveRecipients(),
      ]);

    const now = Date.now();
    const day = 1000 * 60 * 60 * 24;
    const week = day * 7;
    const month = day * 30;

    const totalRevenue = orders.reduce(
      (sum, order) => sum + order.totalAmount,
      0,
    );
    const revenueWithin = (windowMs: number) =>
      orders.reduce((sum, order) => {
        const createdAtRaw = (order as { createdAt?: string | Date | null })
          .createdAt;
        const createdAtValue =
          typeof createdAtRaw === 'string'
            ? createdAtRaw
            : createdAtRaw instanceof Date
              ? createdAtRaw.toISOString()
              : '';
        const createdAt = createdAtValue
          ? new Date(createdAtValue).getTime()
          : 0;
        if (now - createdAt <= windowMs) {
          return sum + order.totalAmount;
        }
        return sum;
      }, 0);

    const pendingOrders = orders.filter(
      (order) => order.status === 'NEW' || order.status === 'CALLED',
    ).length;
    const completedOrders = orders.filter(
      (order) => order.status === 'DELIVERED',
    ).length;
    const cancelledOrders = orders.filter(
      (order) => order.status === 'CANCELLED',
    ).length;
    const telegramClaimedOrders = orders.filter(
      (order) => Boolean(order.telegramClaim?.adminUserId),
    ).length;
    const telegramUnclaimedOrders = orders.filter(
      (order) =>
        (order.status === 'NEW' || order.status === 'CALLED') &&
        !order.telegramClaim?.adminUserId,
    ).length;
    const telegramResponders = this.buildTelegramResponders(orders);

    return {
      stats: {
        totalRevenue,
        dailyRevenue: revenueWithin(day),
        weeklyRevenue: revenueWithin(week),
        monthlyRevenue: revenueWithin(month),
        totalOrders: orders.length,
        pendingOrders,
        completedOrders,
        cancelledOrders,
        totalUsers: usersCount,
        totalProducts: productsCount,
        totalCategories: categoriesCount,
        totalBanners: bannersCount,
        telegramLinkedAdmins,
        telegramClaimedOrders,
        telegramUnclaimedOrders,
      },
      recentOrders: orders.slice(0, 10),
      revenueSeries: {
        weekly: this.buildRevenueSeries(orders, 7),
        monthly: this.buildRevenueSeries(orders, 30).filter(
          (_, index) => index % 5 === 0,
        ),
      },
      telegramResponders,
    };
  }

  async report(period: Period) {
    const overview = await this.overview();
    const revenue =
      period === 'daily'
        ? overview.stats.dailyRevenue
        : period === 'weekly'
          ? overview.stats.weeklyRevenue
          : overview.stats.monthlyRevenue;

    return {
      period,
      summary: {
        orders: overview.stats.totalOrders,
        revenue,
        users: overview.stats.totalUsers,
        products: overview.stats.totalProducts,
        categories: overview.stats.totalCategories,
        banners: overview.stats.totalBanners,
      },
      series:
        period === 'daily'
          ? overview.revenueSeries.weekly.slice(-1)
          : period === 'weekly'
            ? overview.revenueSeries.weekly
            : overview.revenueSeries.monthly,
      recentOrders: overview.recentOrders,
    };
  }

  async notifications(limit: number): Promise<AdminNotificationsResponse> {
    const sourceLimit = Math.min(Math.max(limit * 4, 20), 100);
    const orders =
      await this.ordersRepository.findRecentForNotifications(sourceLimit);
    const notifications = orders
      .flatMap((order) => this.buildOrderNotifications(order))
      .sort(
        (first, second) =>
          new Date(second.createdAt).getTime() -
          new Date(first.createdAt).getTime(),
      )
      .slice(0, limit);

    return {
      data: notifications,
      meta: {
        count: notifications.length,
        limit,
      },
    };
  }

  private buildRevenueSeries(
    items: { totalAmount: number; createdAt?: string }[],
    days: number,
  ): RevenuePoint[] {
    const points = Array.from({ length: days }, (_, index) => {
      const date = new Date();
      date.setDate(date.getDate() - (days - 1 - index));
      const label = new Intl.DateTimeFormat('en-GB', {
        month: 'short',
        day: 'numeric',
      }).format(date);

      return {
        label,
        value: 0,
        key: date.toISOString().slice(0, 10),
      };
    });

    for (const item of items) {
      if (!item.createdAt) continue;
      const key = new Date(item.createdAt).toISOString().slice(0, 10);
      const point = points.find((entry) => entry.key === key);
      if (point) {
        point.value += item.totalAmount;
      }
    }

    return points;
  }

  private buildOrderNotifications(order: Order): AdminNotification[] {
    const createdAt = this.toIsoDate(
      (order as OrderWithTimestamps).createdAt,
    );
    const href = `/orders?search=${encodeURIComponent(order.orderNumber)}`;
    const notifications: AdminNotification[] = [];

    if (createdAt) {
      notifications.push({
        id: `order-created-${order.id}`,
        type: 'order_created',
        severity: order.telegramSent ? 'info' : 'warning',
        title: `Yangi buyurtma ${order.orderNumber}`,
        description: `${order.customer.fullName} ${this.formatCurrency(order.totalAmount)} summalik buyurtma berdi${order.telegramSent ? '.' : '. Telegram xabari hali yuborilmagan.'}`,
        createdAt,
        href,
        orderId: order.id,
      });
    }

    for (const event of order.statusHistory ?? []) {
      const changedAt = this.toIsoDate(event.changedAt);
      if (!changedAt) {
        continue;
      }

      notifications.push({
        id: `order-status-${order.id}-${event.status}-${changedAt}`,
        type: 'order_status',
        severity: this.getStatusSeverity(event.status),
        title: `${order.orderNumber} statusi ${this.getOrderStatusLabel(event.status)} holatiga o‘tdi`,
        description: `${order.customer.fullName} buyurtmasi statusini ${this.getChangedByRoleLabel(event.changedByRole ?? 'system')} yangiladi.`,
        createdAt: changedAt,
        href,
        orderId: order.id,
      });
    }

    return notifications;
  }

  private buildTelegramResponders(orders: Order[]) {
    const respondersMap = new Map<
      string,
      {
        userId: string;
        fullName: string;
        phone: string;
        role: string;
        claimedOrdersCount: number;
        lastClaimedAt?: string;
      }
    >();

    for (const order of orders) {
      const claim = order.telegramClaim;
      if (!claim) {
        continue;
      }

      const current = respondersMap.get(claim.adminUserId);
      const claimedAt = this.toIsoDate(claim.claimedAt);

      if (current) {
        current.claimedOrdersCount += 1;
        if (
          claimedAt &&
          (!current.lastClaimedAt ||
            new Date(claimedAt).getTime() >
              new Date(current.lastClaimedAt).getTime())
        ) {
          current.lastClaimedAt = claimedAt;
        }
        continue;
      }

      respondersMap.set(claim.adminUserId, {
        userId: claim.adminUserId,
        fullName: claim.adminFullName,
        phone: claim.adminPhone,
        role: claim.adminRole,
        claimedOrdersCount: 1,
        lastClaimedAt: claimedAt || undefined,
      });
    }

    return Array.from(respondersMap.values()).sort((first, second) => {
      if (second.claimedOrdersCount !== first.claimedOrdersCount) {
        return second.claimedOrdersCount - first.claimedOrdersCount;
      }

      return new Date(second.lastClaimedAt ?? 0).getTime() -
        new Date(first.lastClaimedAt ?? 0).getTime();
    });
  }

  private getStatusSeverity(status: OrderStatus): AdminNotificationSeverity {
    if (status === 'DELIVERED') {
      return 'success';
    }

    if (status === 'CANCELLED') {
      return 'danger';
    }

    if (status === 'NEW' || status === 'CALLED') {
      return 'warning';
    }

    return 'info';
  }

  private getOrderStatusLabel(status: OrderStatus): string {
    const labels: Record<OrderStatus, string> = {
      NEW: 'Yangi',
      CALLED: 'Qo‘ng‘iroq qilindi',
      CONFIRMED: 'Tasdiqlandi',
      PREPARING: 'Tayyorlanmoqda',
      SHIPPING: 'Yetkazilmoqda',
      DELIVERED: 'Yetkazildi',
      RETURNED: 'Qaytarildi',
      CANCELLED: 'Bekor qilindi',
    };

    return labels[status];
  }

  private getChangedByRoleLabel(changedByRole: string): string {
    const labels: Record<string, string> = {
      admin: 'admin',
      manager: 'manager',
      superadmin: 'super admin',
      system: 'tizim',
    };

    return labels[changedByRole] ?? changedByRole;
  }

  private formatCurrency(value: number): string {
    return `${new Intl.NumberFormat('uz-UZ').format(value)} сум`;
  }

  private toIsoDate(value?: string | Date | null): string {
    if (!value) {
      return '';
    }

    return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
  }
}

type OrderWithTimestamps = Order & {
  createdAt?: string | Date | null;
  updatedAt?: string | Date | null;
};
