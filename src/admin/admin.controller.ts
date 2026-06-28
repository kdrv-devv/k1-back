import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { AuthTokenGuard } from '../auth/guards/auth-token.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { AdminService } from './admin.service';
import { ListAdminNotificationsQueryDto } from './dto/list-admin-notifications.query';

@Controller('admin')
@UseGuards(AuthTokenGuard, RolesGuard)
@Roles('superadmin')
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

  @Roles('manager', 'admin', 'superadmin')
  @Get('notifications')
  notifications(@Query() query: ListAdminNotificationsQueryDto) {
    return this.adminService.notifications(query.limit);
  }
}
