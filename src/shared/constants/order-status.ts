export const ORDER_STATUSES = [
  'NEW',
  'CALLED',
  'CONFIRMED',
  'PREPARING',
  'SHIPPING',
  'DELIVERED',
  'RETURNED',
  'CANCELLED',
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];
