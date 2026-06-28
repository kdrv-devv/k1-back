import {
  Body,
  Controller,
  Get,
  Patch,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { SettingsService } from '../services/settings.service';
import {
  SettingsImageService,
  type SettingsImageUploadResult,
  type UploadedSettingsImageFile,
} from '../services/settings-image.service';
import { UpdateSettingsDto } from '../dto/update-settings.dto';
import { AuthTokenGuard } from '../../auth/guards/auth-token.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { Roles } from '../../auth/decorators/roles.decorator';

@Controller('settings')
export class SettingsController {
  constructor(
    private readonly settingsService: SettingsService,
    private readonly settingsImageService: SettingsImageService,
  ) {}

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
  @Post('upload-promotion-image')
  @UseInterceptors(
    FileInterceptor('image', {
      storage: memoryStorage(),
      limits: {
        fileSize: 5 * 1024 * 1024,
      },
    }),
  )
  uploadPromotionImage(
    @UploadedFile() file?: UploadedSettingsImageFile,
  ): Promise<SettingsImageUploadResult> {
    return this.settingsImageService.upload(file);
  }

  @UseGuards(AuthTokenGuard, RolesGuard)
  @Roles('admin', 'superadmin')
  @Patch()
  update(@Body() dto: UpdateSettingsDto) {
    return this.settingsService.update(dto);
  }
}
