import { forwardRef, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AuthModule } from '../auth/auth.module';
import { CartModule } from '../cart/cart.module';
import { UsersModule } from '../users/users.module';
import { TelegramModule } from '../telegram/telegram.module';
import { ProductsModule } from '../products/products.module';
import { PartnersModule } from '../partners/partners.module';
import { OrdersController } from './controllers/orders.controller';
import { OrdersRepository } from './repositories/orders.repository';
import { OrdersService } from './services/orders.service';
import { PartnerWithdrawalsRepository } from './repositories/partner-withdrawals.repository';
import { PartnerWithdrawal, PartnerWithdrawalSchema } from './schemas/partner-withdrawal.schema';
import {
  Order,
  OrderSchema,
  OrderItemSchema,
  OrderCustomerSchema,
  OrderDeliveryInfoSchema,
} from './schemas/order.schema';

@Module({
  imports: [
    forwardRef(() => AuthModule),
    forwardRef(() => UsersModule),
    CartModule,
    forwardRef(() => TelegramModule),
    forwardRef(() => ProductsModule),
    PartnersModule,
    MongooseModule.forFeature([
      { name: Order.name, schema: OrderSchema },
      { name: 'OrderItem', schema: OrderItemSchema },
      { name: 'OrderCustomer', schema: OrderCustomerSchema },
      { name: 'OrderDeliveryInfo', schema: OrderDeliveryInfoSchema },
      { name: PartnerWithdrawal.name, schema: PartnerWithdrawalSchema },
    ]),
  ],
  controllers: [OrdersController],
  providers: [OrdersRepository, PartnerWithdrawalsRepository, OrdersService],
  exports: [OrdersRepository, OrdersService, MongooseModule],
})
export class OrdersModule {}
