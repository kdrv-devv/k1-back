import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { BannersService } from '../services/banners.service';
import { CreateBannerDto } from '../dto/create-banner.dto';
import { UpdateBannerDto } from '../dto/update-banner.dto';
import { ListBannersQueryDto } from '../dto/list-banners.query';
import { AuthTokenGuard } from '../../auth/guards/auth-token.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { Roles } from '../../auth/decorators/roles.decorator';
import type { BannerImageUploadResult, UploadedImageFile } from '../services/banner-image.service';

@Controller('banners')
export class BannersController {
  constructor(private readonly bannersService: BannersService) {}

  @UseGuards(AuthTokenGuard, RolesGuard)
  @Roles('admin', 'superadmin')
  @Post()
  create(@Body() dto: CreateBannerDto) {
    return this.bannersService.create(dto);
  }

  @Post('upload-image')
  @UseGuards(AuthTokenGuard, RolesGuard)
  @Roles('admin', 'superadmin')
  @UseInterceptors(
    FileInterceptor('image', {
      storage: memoryStorage(),
      limits: {
        fileSize: 5 * 1024 * 1024,
      },
    }),
  )
  uploadImage(
    @UploadedFile() file?: UploadedImageFile,
  ): Promise<BannerImageUploadResult> {
    return this.bannersService.uploadImage(file);
  }

  @UseGuards(AuthTokenGuard, RolesGuard)
  @Roles('admin', 'superadmin')
  @Get()
  findAll(@Query() query: ListBannersQueryDto) {
    return this.bannersService.findAll(query);
  }

  @Get('public')
  findPublic() {
    return this.bannersService.findPublic();
  }

  @UseGuards(AuthTokenGuard, RolesGuard)
  @Roles('admin', 'superadmin')
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.bannersService.findOne(id);
  }

  @UseGuards(AuthTokenGuard, RolesGuard)
  @Roles('admin', 'superadmin')
  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateBannerDto) {
    return this.bannersService.update(id, dto);
  }

  @UseGuards(AuthTokenGuard, RolesGuard)
  @Roles('admin', 'superadmin')
  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.bannersService.remove(id);
  }
}
