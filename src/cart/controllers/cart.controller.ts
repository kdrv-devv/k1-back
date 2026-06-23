import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import { CartService } from '../services/cart.service';
import { UpsertCartItemDto } from '../dto/upsert-cart-item.dto';
import { AuthTokenGuard } from '../../auth/guards/auth-token.guard';
import { Request } from 'express';

interface RequestWithUser extends Request {
  user?: { id: string };
}

@UseGuards(AuthTokenGuard)
@Controller('cart')
export class CartController {
  constructor(private readonly cartService: CartService) {}

  @Get('me')
  getCart(@Req() request: RequestWithUser) {
    return this.cartService.getCart(request.user?.id ?? '');
  }

  @Post('items')
  addItem(@Req() request: RequestWithUser, @Body() dto: UpsertCartItemDto) {
    return this.cartService.addItem(request.user?.id ?? '', dto);
  }

  @Put('items/:productId')
  updateQuantity(
    @Req() request: RequestWithUser,
    @Param('productId') productId: string,
    @Body('quantity') quantity: number,
  ) {
    return this.cartService.updateQuantity(
      request.user?.id ?? '',
      productId,
      Number(quantity),
    );
  }

  @Delete('items/:productId')
  removeItem(
    @Req() request: RequestWithUser,
    @Param('productId') productId: string,
  ) {
    return this.cartService.removeItem(request.user?.id ?? '', productId);
  }

  @Delete('me')
  clear(@Req() request: RequestWithUser) {
    return this.cartService.clear(request.user?.id ?? '');
  }
}
