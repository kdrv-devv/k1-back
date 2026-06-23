import { Body, Controller, Get, Patch, UseGuards } from '@nestjs/common';
import { SettingsService } from '../services/settings.service';
import { UpdateSettingsDto } from '../dto/update-settings.dto';
import { AuthTokenGuard } from '../../auth/guards/auth-token.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { Roles } from '../../auth/decorators/roles.decorator';

@Controller('settings')
export class SettingsController {
  constructor(private readonly settingsService: SettingsService) {}

  @Get()
  findPublic() {
    return this.settingsService.findPublic();
  }

  @UseGuards(AuthTokenGuard, RolesGuard)
  @Roles('admin', 'superadmin')
  @Get('admin')
  findAdmin() {
    return this.settingsService.findAdmin();
  }

  @UseGuards(AuthTokenGuard, RolesGuard)
  @Roles('admin', 'superadmin')
  @Patch()
  update(@Body() dto: UpdateSettingsDto) {
    return this.settingsService.update(dto);
  }
}
