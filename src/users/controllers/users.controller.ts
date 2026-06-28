import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Request } from 'express';
import { UsersService } from '../services/users.service';
import { CreateUserDto } from '../dto/create-user.dto';
import { UpdateUserDto } from '../dto/update-user.dto';
import { ListUsersQueryDto } from '../dto/list-users.query';
import { CreateUserAddressDto } from '../dto/create-user-address.dto';
import { UpdateUserAddressDto } from '../dto/update-user-address.dto';
import { AuthTokenGuard } from '../../auth/guards/auth-token.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { Roles } from '../../auth/decorators/roles.decorator';

interface RequestWithUser extends Request {
  user?: { id: string; phone: string; role: string };
}

@Controller('users')
@UseGuards(AuthTokenGuard, RolesGuard)
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('me/addresses')
  findMyAddresses(@Req() request: RequestWithUser) {
    return this.usersService.findAddresses(request.user?.id ?? '');
  }

  @Post('me/addresses')
  createMyAddress(
    @Req() request: RequestWithUser,
    @Body() dto: CreateUserAddressDto,
  ) {
    return this.usersService.createAddress(request.user?.id ?? '', dto);
  }

  @Patch('me/addresses/:addressId')
  updateMyAddress(
    @Req() request: RequestWithUser,
    @Param('addressId') addressId: string,
    @Body() dto: UpdateUserAddressDto,
  ) {
    return this.usersService.updateAddress(
      request.user?.id ?? '',
      addressId,
      dto,
    );
  }

  @Delete('me/addresses/:addressId')
  deleteMyAddress(
    @Req() request: RequestWithUser,
    @Param('addressId') addressId: string,
  ) {
    return this.usersService.deleteAddress(request.user?.id ?? '', addressId);
  }

  @Patch('me/addresses/:addressId/default')
  setMyDefaultAddress(
    @Req() request: RequestWithUser,
    @Param('addressId') addressId: string,
  ) {
    return this.usersService.setDefaultAddress(
      request.user?.id ?? '',
      addressId,
    );
  }

  @Post()
  @Roles('superadmin')
  create(@Body() dto: CreateUserDto) {
    return this.usersService.create(dto);
  }

  @Get()
  @Roles('superadmin')
  findAll(@Query() query: ListUsersQueryDto) {
    return this.usersService.findAll(query);
  }

  @Get(':id')
  @Roles('superadmin')
  findOne(@Param('id') id: string) {
    return this.usersService.findOne(id);
  }

  @Patch(':id')
  @Roles('superadmin')
  update(
    @Req() request: RequestWithUser,
    @Param('id') id: string,
    @Body() dto: UpdateUserDto,
  ) {
    return this.usersService.update(id, dto, request.user?.id);
  }

  @Delete(':id')
  @Roles('superadmin')
  remove(@Req() request: RequestWithUser, @Param('id') id: string) {
    return this.usersService.remove(id, request.user?.id);
  }
}
