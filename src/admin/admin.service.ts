import { Injectable } from '@nestjs/common';
import { CategoriesRepository } from '../categories/repositories/categories.repository';
import { BannersRepository } from '../banners/repositories/banners.repository';
import { ProductsRepository } from '../products/repositories/products.repository';
import { OrdersRepository } from '../orders/repositories/orders.repository';
import { UsersRepository } from '../users/repositories/users.repository';
import type { AdminOverview, RevenuePoint } from './admin.types';

type Period = 'daily' | 'weekly' | 'monthly';

@Injectable()
export class AdminService {
  constructor(
    private readonly usersRepository: UsersRepository,
    private readonly productsRepository: ProductsRepository,
    private readonly ordersRepository: OrdersRepository,
    private readonly categoriesRepository: CategoriesRepository,
    private readonly bannersRepository: BannersRepository,
  ) {}

  async overview(): Promise<AdminOverview> {
    const [usersCount, productsCount, categoriesCount, bannersCount, orders] =
      await Promise.all([
        this.usersRepository.count(),
        this.productsRepository.count(),
        this.categoriesRepository.count(),
        this.bannersRepository.count(),
        this.ordersRepository.findAll({
          page: '1',
          limit: '500',
          sortBy: 'createdAt',
          sortOrder: 'desc',
        }),
      ]);

    const now = Date.now();
    const day = 1000 * 60 * 60 * 24;
    const week = day * 7;
    const month = day * 30;

    const totalRevenue = orders.data.reduce(
      (sum, order) => sum + order.totalAmount,
      0,
    );
    const revenueWithin = (windowMs: number) =>
      orders.data.reduce((sum, order) => {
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

    const pendingOrders = orders.data.filter(
      (order) => order.status === 'NEW' || order.status === 'CALLED',
    ).length;
    const completedOrders = orders.data.filter(
      (order) => order.status === 'DELIVERED',
    ).length;
    const cancelledOrders = orders.data.filter(
      (order) => order.status === 'CANCELLED',
    ).length;

    return {
      stats: {
        totalRevenue,
        dailyRevenue: revenueWithin(day),
        weeklyRevenue: revenueWithin(week),
        monthlyRevenue: revenueWithin(month),
        totalOrders: orders.meta.total,
        pendingOrders,
        completedOrders,
        cancelledOrders,
        totalUsers: usersCount,
        totalProducts: productsCount,
        totalCategories: categoriesCount,
        totalBanners: bannersCount,
      },
      recentOrders: orders.data.slice(0, 10),
      revenueSeries: {
        weekly: this.buildRevenueSeries(orders.data, 7),
        monthly: this.buildRevenueSeries(orders.data, 30).filter(
          (_, index) => index % 5 === 0,
        ),
      },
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
}
