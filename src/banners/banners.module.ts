import { forwardRef, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AuthModule } from '../auth/auth.module';
import { UsersModule } from '../users/users.module';
import { BannersController } from './controllers/banners.controller';
import { BannersRepository } from './repositories/banners.repository';
import { BannersService } from './services/banners.service';
import { BannerImageService } from './services/banner-image.service';
import { Banner, BannerSchema } from './schemas/banner.schema';

@Module({
  imports: [
    AuthModule,
    forwardRef(() => UsersModule),
    MongooseModule.forFeature([{ name: Banner.name, schema: BannerSchema }]),
  ],
  controllers: [BannersController],
  providers: [BannersRepository, BannerImageService, BannersService],
  exports: [BannersRepository, BannerImageService, BannersService, MongooseModule],
})
export class BannersModule {}
