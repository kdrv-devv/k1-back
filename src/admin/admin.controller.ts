import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { AuthTokenGuard } from '../auth/guards/auth-token.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { AdminService } from './admin.service';

@Controller('admin')
@UseGuards(AuthTokenGuard, RolesGuard)
@Roles('admin', 'superadmin')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('overview')
  overview() {
    return this.adminService.overview();
  }

  @Get('reports')
  report(@Query('period') period: 'daily' | 'weekly' | 'monthly' = 'daily') {
    return this.adminService.report(period);
  }
}
