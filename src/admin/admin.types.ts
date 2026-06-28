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
    telegramLinkedAdmins: number;
    telegramClaimedOrders: number;
    telegramUnclaimedOrders: number;
  };
  recentOrders: Order[];
  revenueSeries: {
    weekly: RevenuePoint[];
    monthly: RevenuePoint[];
  };
  telegramResponders: Array<{
    userId: string;
    fullName: string;
    phone: string;
    role: string;
    claimedOrdersCount: number;
    lastClaimedAt?: string;
  }>;
};

export type AdminNotificationType = 'order_created' | 'order_status';

export type AdminNotificationSeverity =
  | 'info'
  | 'success'
  | 'warning'
  | 'danger';

export type AdminNotification = {
  id: string;
  type: AdminNotificationType;
  severity: AdminNotificationSeverity;
  title: string;
  description: string;
  createdAt: string;
  href: string;
  orderId?: string;
};

export type AdminNotificationsResponse = {
  data: AdminNotification[];
  meta: {
    count: number;
    limit: number;
  };
};
