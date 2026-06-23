export class UpdateOrderStatusDto {
  status!:
    | 'NEW'
    | 'CALLED'
    | 'CONFIRMED'
    | 'PREPARING'
    | 'SHIPPING'
    | 'DELIVERED'
    | 'CANCELLED';
}
