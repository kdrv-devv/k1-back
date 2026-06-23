import type { Order } from '../orders/schemas/order.schema';

export type RevenuePoint = {
  label: string;
  value: number;
  key: string;
};

export type AdminOverview = {
  stats: {
    totalRevenue: number;
    dailyRevenue: number;
    weeklyRevenue: number;
    monthlyRevenue: number;
    totalOrders: number;
    pendingOrders: number;
    completedOrders: number;
    cancelledOrders: number;
    totalUsers: number;
    totalProducts: number;
    totalCategories: number;
    totalBanners: number;
  };
  recentOrders: Order[];
  revenueSeries: {
    weekly: RevenuePoint[];
    monthly: RevenuePoint[];
  };
};
