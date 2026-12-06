import { IsIn } from 'class-validator';
import { ORDER_STATUSES } from '../../shared/constants/order-status';

export class UpdateOrderStatusDto {
  @IsIn(ORDER_STATUSES)
  status!:
    | 'NEW'
    | 'CALLED'
    | 'CONFIRMED'
    | 'PREPARING'
    | 'SHIPPING'
    | 'DELIVERED'
    | 'RETURNED'
    | 'CANCELLED';
}
