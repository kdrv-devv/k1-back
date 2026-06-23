export class CreateOrderDto {
  deliveryInfo?: {
    address?: string;
    city?: string;
    note?: string;
  };
  items?: Array<{
    productId: string;
    title: string;
    slug: string;
    image: string;
    price: number;
    quantity: number;
  }>;
}
