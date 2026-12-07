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
import { CreatePartnerOrderDto } from '../dto/create-partner-order.dto';
import { RequestPartnerWithdrawalDto } from '../dto/request-partner-withdrawal.dto';
import { UpdateOrderStatusDto } from '../dto/update-order-status.dto';
import { ListOrdersQueryDto } from '../dto/list-orders.query';
import { AuthTokenGuard } from '../../auth/guards/auth-token.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { Roles } from '../../auth/decorators/roles.decorator';
import { PARTNER_CABINET_ROLES } from '../../shared/constants/user-roles';

interface RequestWithUser extends Request {
  user?: { id: string; role?: string };
}

@Controller('orders')
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Post('partner-checkout')
  partnerCheckout(@Body() dto: CreatePartnerOrderDto) {
    return this.ordersService.partnerCheckout(dto);
  }

  @Get('partner/me')
  @UseGuards(AuthTokenGuard, RolesGuard)
  @Roles(...PARTNER_CABINET_ROLES)
  partnerOverview(@Req() request: RequestWithUser) {
    return this.ordersService.partnerOverview(request.user?.id ?? '');
  }

  @Post('partner/withdrawals')
  @UseGuards(AuthTokenGuard, RolesGuard)
  @Roles(...PARTNER_CABINET_ROLES)
  requestPartnerWithdrawal(@Req() request: RequestWithUser, @Body() dto: RequestPartnerWithdrawalDto) {
    return this.ordersService.requestPartnerWithdrawal(request.user?.id ?? '', dto);
  }

  @Get('partner/withdrawals')
  @UseGuards(AuthTokenGuard, RolesGuard)
  @Roles(...PARTNER_CABINET_ROLES)
  myPartnerWithdrawals(@Req() request: RequestWithUser) {
    return this.ordersService.myPartnerWithdrawals(request.user?.id ?? '');
  }

  @Get('admin/partner-withdrawals')
  @UseGuards(AuthTokenGuard, RolesGuard)
  @Roles('superadmin')
  pendingPartnerWithdrawals() { return this.ordersService.pendingPartnerWithdrawals(); }

  @Patch('admin/partner-withdrawals/:id/approve')
  @UseGuards(AuthTokenGuard, RolesGuard)
  @Roles('superadmin')
  approvePartnerWithdrawal(@Req() request: RequestWithUser, @Param('id') id: string) {
    return this.ordersService.decidePartnerWithdrawal(id, 'APPROVED', request.user?.id ?? '');
  }

  @Patch('admin/partner-withdrawals/:id/reject')
  @UseGuards(AuthTokenGuard, RolesGuard)
  @Roles('superadmin')
  rejectPartnerWithdrawal(@Req() request: RequestWithUser, @Param('id') id: string) {
    return this.ordersService.decidePartnerWithdrawal(id, 'REJECTED', request.user?.id ?? '');
  }

  @Get('admin/partners/:id/overview')
  @UseGuards(AuthTokenGuard, RolesGuard)
  @Roles('superadmin')
  adminPartnerOverview(@Param('id') id: string) { return this.ordersService.partnerOverview(id); }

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
