import { Body, Controller, Get, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { AuthTokenGuard } from '../../auth/guards/auth-token.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { Roles } from '../../auth/decorators/roles.decorator';
import { PartnersService } from '../services/partners.service';
import { CreatePartnerStreamDto } from '../dto/create-partner-stream.dto';
import { SetPartnerCommissionDto } from '../dto/set-partner-commission.dto';
import { CreatePartnerAccountDto } from '../dto/create-partner-account.dto';
import { PARTNER_CABINET_ROLES } from '../../shared/constants/user-roles';

interface PartnerRequest extends Request { user?: { id: string; role: string } }

@Controller('partners')
export class PartnersController {
  constructor(private readonly partners: PartnersService) {}

  @Get('streams/:code')
  resolve(@Param('code') code: string) { return this.partners.resolveStream(code); }

  @Post('streams')
  @UseGuards(AuthTokenGuard, RolesGuard)
  @Roles(...PARTNER_CABINET_ROLES)
  create(@Req() request: PartnerRequest, @Body() dto: CreatePartnerStreamDto) {
    return this.partners.createStream(request.user?.id ?? '', dto);
  }

  @Get('me/streams')
  @UseGuards(AuthTokenGuard, RolesGuard)
  @Roles(...PARTNER_CABINET_ROLES)
  mine(@Req() request: PartnerRequest, @Query('page') page?: string, @Query('productIds') productIds?: string) {
    return this.partners.listMyStreams(request.user?.id ?? '', Number(page || 1), productIds);
  }

  @Post('admin/accounts')
  @UseGuards(AuthTokenGuard, RolesGuard)
  @Roles('superadmin')
  createAccount(@Body() dto: CreatePartnerAccountDto) { return this.partners.createAccount(dto); }

  @Get('admin/accounts')
  @UseGuards(AuthTokenGuard, RolesGuard)
  @Roles('superadmin')
  listAccounts(@Query('page') page?: string) { return this.partners.listAccounts(Number(page || 1)); }

  @Get('admin/accounts/:id/streams')
  @UseGuards(AuthTokenGuard, RolesGuard)
  @Roles('superadmin')
  listAccountStreams(@Param('id') id: string) { return this.partners.listMyStreams(id, 1); }

  @Patch('commissions/:productId')
  @UseGuards(AuthTokenGuard, RolesGuard)
  @Roles('superadmin')
  setCommission(@Param('productId') productId: string, @Body() dto: SetPartnerCommissionDto) {
    return this.partners.setProductCommission(productId, dto.amount);
  }
}
