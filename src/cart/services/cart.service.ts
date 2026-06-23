import { Injectable } from '@nestjs/common';
import { CartRepository } from '../repositories/cart.repository';
import { UpsertCartItemDto } from '../dto/upsert-cart-item.dto';

@Injectable()
export class CartService {
  constructor(private readonly cartRepository: CartRepository) {}

  getCart(userId: string) {
    return this.cartRepository.upsertEmpty(userId);
  }

  addItem(userId: string, dto: UpsertCartItemDto) {
    return this.cartRepository.addItem(userId, dto);
  }

  updateQuantity(userId: string, productId: string, quantity: number) {
    return this.cartRepository.updateQuantity(userId, productId, quantity);
  }

  removeItem(userId: string, productId: string) {
    return this.cartRepository.removeItem(userId, productId);
  }

  clear(userId: string) {
    return this.cartRepository.clear(userId);
  }
}
