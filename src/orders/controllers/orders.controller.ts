import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Request } from 'express';
import { OrdersService } from '../services/orders.service';
import { CreateOrderDto } from '../dto/create-order.dto';
import { UpdateOrderStatusDto } from '../dto/update-order-status.dto';
import { ListOrdersQueryDto } from '../dto/list-orders.query';
import { AuthTokenGuard } from '../../auth/guards/auth-token.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { Roles } from '../../auth/decorators/roles.decorator';

interface RequestWithUser extends Request {
  user?: { id: string; role?: string };
}

@Controller('orders')
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @UseGuards(AuthTokenGuard)
  @Post('checkout')
  checkout(@Req() request: RequestWithUser, @Body() dto: CreateOrderDto) {
    return this.ordersService.checkout(request.user?.id ?? '', dto);
  }

  @UseGuards(AuthTokenGuard, RolesGuard)
  @Roles('admin', 'superadmin', 'manager')
  @Get()
  findAll(@Query() query: ListOrdersQueryDto) {
    return this.ordersService.findAll(query);
  }

  @UseGuards(AuthTokenGuard)
  @Get('me')
  findMine(
    @Req() request: RequestWithUser,
    @Query() query: ListOrdersQueryDto,
  ) {
    return this.ordersService.findMine(request.user?.id ?? '', query);
  }

  @UseGuards(AuthTokenGuard, RolesGuard)
  @Roles('admin', 'superadmin', 'manager')
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.ordersService.findOne(id);
  }

  @UseGuards(AuthTokenGuard, RolesGuard)
  @Roles('admin', 'superadmin', 'manager')
  @Patch(':id/status')
  updateStatus(
    @Req() request: RequestWithUser,
    @Param('id') id: string,
    @Body() dto: UpdateOrderStatusDto,
  ) {
    return this.ordersService.updateStatus(
      id,
      dto,
      request.user?.role ?? 'admin',
    );
  }
}
