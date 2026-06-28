import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Cart, CartDocument, CartItem } from '../schemas/cart.schema';
import { UpsertCartItemDto } from '../dto/upsert-cart-item.dto';

@Injectable()
export class CartRepository {
  constructor(
    @InjectModel(Cart.name)
    private readonly cartModel: Model<CartDocument>,
  ) {}

  async findByUserId(userId: string): Promise<Cart | null> {
    return this.cartModel.findOne({ userId }).lean<Cart>().exec();
  }

  async getCart(userId: string): Promise<Cart> {
    return this.upsertEmpty(userId);
  }

  async upsertEmpty(userId: string): Promise<Cart> {
    const existing = await this.cartModel
      .findOne({ userId })
      .lean<Cart>()
      .exec();
    if (existing) {
      return existing;
    }

    return this.cartModel
      .create({ userId, items: [] })
      .then((doc) => doc.toObject<Cart>());
  }

  async setItems(userId: string, items: CartItem[]): Promise<Cart> {
    const cart = await this.cartModel
      .findOneAndUpdate(
        { userId },
        { userId, items },
        { returnDocument: 'after', upsert: true },
      )
      .lean<Cart>()
      .exec();
    return cart;
  }

  async addItem(userId: string, dto: UpsertCartItemDto): Promise<Cart> {
    const cart = await this.upsertEmpty(userId);
    const items = [...cart.items];
    const index = items.findIndex((item) => item.productId === dto.productId);

    if (index >= 0) {
      const quantity = items[index].quantity + dto.quantity;
      items[index] = {
        ...items[index],
        quantity,
        totalPrice: quantity * items[index].price,
      };
    } else {
      items.push({
        ...dto,
        quantity: Math.max(dto.quantity, 1),
        totalPrice: dto.price * Math.max(dto.quantity, 1),
      });
    }

    return this.setItems(userId, items);
  }

  async updateQuantity(
    userId: string,
    productId: string,
    quantity: number,
  ): Promise<Cart | null> {
    const cart = await this.upsertEmpty(userId);
    const items = cart.items
      .map((item) =>
        item.productId === productId
          ? {
              ...item,
              quantity: Math.max(1, quantity),
              totalPrice: item.price * Math.max(1, quantity),
            }
          : item,
      )
      .filter((item) => item.quantity > 0);

    return this.setItems(userId, items);
  }

  async removeItem(userId: string, productId: string): Promise<Cart | null> {
    const cart = await this.upsertEmpty(userId);
    const items = cart.items.filter((item) => item.productId !== productId);
    return this.setItems(userId, items);
  }

  async clear(userId: string): Promise<Cart | null> {
    return this.setItems(userId, []);
  }
}
