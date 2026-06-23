import {
  ConflictException,
  Injectable,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { BannersRepository } from '../repositories/banners.repository';
import { CreateBannerDto } from '../dto/create-banner.dto';
import { UpdateBannerDto } from '../dto/update-banner.dto';
import { ListBannersQueryDto } from '../dto/list-banners.query';
import { DEFAULT_BANNERS } from '../../shared/constants/seed-data';
import { BannerImageService, type UploadedImageFile } from './banner-image.service';

@Injectable()
export class BannersService implements OnModuleInit {
  constructor(
    private readonly bannersRepository: BannersRepository,
    private readonly bannerImageService: BannerImageService,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.bannersRepository.seed([...DEFAULT_BANNERS]);
  }

  async create(dto: CreateBannerDto) {
    const existing = await this.bannersRepository.findById(dto.id ?? '');
    if (existing) {
      throw new ConflictException('Banner id already exists');
    }

    return this.bannersRepository.create({
      ...dto,
      id: dto.id ?? `banner-${Date.now()}`,
    });
  }

  async findAll(query: ListBannersQueryDto) {
    const isActive =
      query.isActive === undefined
        ? undefined
        : query.isActive === 'true' || query.isActive === '1';

    return this.bannersRepository.findAll(query, isActive);
  }

  async uploadImage(file?: UploadedImageFile) {
    return this.bannerImageService.upload(file);
  }

  async findPublic() {
    return this.bannersRepository.findActive();
  }

  async findOne(id: string) {
    const banner = await this.bannersRepository.findById(id);
    if (!banner) {
      throw new NotFoundException('Banner not found');
    }

    return banner;
  }

  async update(id: string, dto: UpdateBannerDto) {
    const banner = await this.bannersRepository.update(id, dto);
    if (!banner) {
      throw new NotFoundException('Banner not found');
    }

    return banner;
  }

  async remove(id: string) {
    await this.findOne(id);
    await this.bannersRepository.delete(id);
    return { success: true };
  }
}
