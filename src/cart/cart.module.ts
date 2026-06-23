import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AuthModule } from '../auth/auth.module';
import { UsersModule } from '../users/users.module';
import { CartController } from './controllers/cart.controller';
import { CartRepository } from './repositories/cart.repository';
import { CartService } from './services/cart.service';
import { Cart, CartSchema, CartItemSchema } from './schemas/cart.schema';

@Module({
  imports: [
    AuthModule,
    UsersModule,
    MongooseModule.forFeature([
      { name: Cart.name, schema: CartSchema },
      { name: 'CartItem', schema: CartItemSchema },
    ]),
  ],
  controllers: [CartController],
  providers: [CartRepository, CartService],
  exports: [CartRepository, CartService, MongooseModule],
})
export class CartModule {}
