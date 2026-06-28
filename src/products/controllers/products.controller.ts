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
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { Request } from 'express';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { ProductsService } from '../services/products.service';
import { CreateProductDto } from '../dto/create-product.dto';
import { UpdateProductDto } from '../dto/update-product.dto';
import { CreateProductReviewDto } from '../dto/create-product-review.dto';
import { ListProductsQueryDto } from '../dto/list-products.query';
import { AuthTokenGuard } from '../../auth/guards/auth-token.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { Roles } from '../../auth/decorators/roles.decorator';
import type {
  ProductImageUploadResult,
  UploadedImageFile,
} from '../services/product-image.service';

interface RequestWithUser extends Request {
  user?: { id: string; role?: string };
}

interface CreateReviewByBodyDto {
  productId: string;
  orderId: string;
  rating: number;
  comment: string;
}

@Controller('products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Post()
  @UseGuards(AuthTokenGuard, RolesGuard)
  @Roles('admin', 'superadmin')
  create(@Body() dto: CreateProductDto) {
    return this.productsService.create(dto);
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
  ): Promise<ProductImageUploadResult> {
    return this.productsService.uploadImage(file);
  }

  @Get()
  @UseGuards(AuthTokenGuard, RolesGuard)
  @Roles('admin', 'superadmin')
  findAll(@Query() query: ListProductsQueryDto) {
    return this.productsService.findAll(query);
  }

  @Get('public')
  findPublic(@Query() query: ListProductsQueryDto) {
    return this.productsService.findPublic(query);
  }

  @Get('slug/:slug')
  findBySlug(@Param('slug') slug: string) {
    return this.productsService.findBySlug(slug);
  }

  @Get('slug/:slug/related')
  related(@Param('slug') slug: string) {
    return this.productsService.related(slug);
  }

  @UseGuards(AuthTokenGuard)
  @Post(':id/reviews')
  createReview(
    @Req() request: RequestWithUser,
    @Param('id') id: string,
    @Body() dto: CreateProductReviewDto,
  ) {
    return this.productsService.createReview(id, request.user?.id ?? '', dto);
  }

  @UseGuards(AuthTokenGuard)
  @Post('reviews')
  createReviewByBody(
    @Req() request: RequestWithUser,
    @Body() dto: CreateReviewByBodyDto,
  ) {
    return this.productsService.createReview(dto.productId, request.user?.id ?? '', {
      orderId: dto.orderId,
      rating: dto.rating,
      comment: dto.comment,
    });
  }

  @Get(':id')
  @UseGuards(AuthTokenGuard, RolesGuard)
  @Roles('admin', 'superadmin')
  findOne(@Param('id') id: string) {
    return this.productsService.findOne(id);
  }

  @Patch(':id')
  @UseGuards(AuthTokenGuard, RolesGuard)
  @Roles('admin', 'superadmin')
  update(@Param('id') id: string, @Body() dto: UpdateProductDto) {
    return this.productsService.update(id, dto);
  }

  @Delete(':id')
  @UseGuards(AuthTokenGuard, RolesGuard)
  @Roles('admin', 'superadmin')
  remove(@Param('id') id: string) {
    return this.productsService.remove(id);
  }
}
