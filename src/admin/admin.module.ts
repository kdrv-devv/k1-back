import { Module } from '@nestjs/common';
import { CategoriesModule } from '../categories/categories.module';
import { BannersModule } from '../banners/banners.module';
import { ProductsModule } from '../products/products.module';
import { OrdersModule } from '../orders/orders.module';
import { TelegramModule } from '../telegram/telegram.module';
import { UsersModule } from '../users/users.module';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';

@Module({
  imports: [
    CategoriesModule,
    BannersModule,
    ProductsModule,
    OrdersModule,
    TelegramModule,
    UsersModule,
  ],
  controllers: [AdminController],
  providers: [AdminService],
})
export class AdminModule {}
