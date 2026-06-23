import {
  ConflictException,
  Injectable,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { CategoriesRepository } from '../repositories/categories.repository';
import { CreateCategoryDto } from '../dto/create-category.dto';
import { UpdateCategoryDto } from '../dto/update-category.dto';
import { ListCategoriesQueryDto } from '../dto/list-categories.query';
import { DEFAULT_CATEGORIES } from '../../shared/constants/seed-data';
import { slugify } from '../../shared/utils/slugify';

@Injectable()
export class CategoriesService implements OnModuleInit {
  constructor(private readonly categoriesRepository: CategoriesRepository) {}

  async onModuleInit(): Promise<void> {
    await this.categoriesRepository.seed(
      DEFAULT_CATEGORIES.map((category) => ({
        ...category,
      })),
    );
  }

  async create(dto: CreateCategoryDto) {
    const slug = dto.slug ?? slugify(dto.name);
    const existing = await this.categoriesRepository.findBySlug(slug);
    if (existing) {
      throw new ConflictException('Category slug already exists');
    }

    return this.categoriesRepository.create({
      ...dto,
      id: dto.id ?? slugify(dto.name),
      slug,
      isActive: dto.isActive ?? true,
      sortOrder: dto.sortOrder ?? 0,
    });
  }

  async findAll(query: ListCategoriesQueryDto) {
    const isActive =
      query.isActive === undefined
        ? undefined
        : query.isActive === 'true' || query.isActive === '1';

    return this.categoriesRepository.findAll(query, {
      search: query.search,
      isActive,
    });
  }

  async findPublic() {
    return this.categoriesRepository.findActive();
  }

  async findOne(id: string) {
    const category = await this.categoriesRepository.findById(id);
    if (!category) {
      throw new NotFoundException('Category not found');
    }

    return category;
  }

  async update(id: string, dto: UpdateCategoryDto) {
    if (dto.slug) {
      const existing = await this.categoriesRepository.findBySlug(dto.slug);
      if (existing && existing.id !== id) {
        throw new ConflictException('Category slug already exists');
      }
    }

    const category = await this.categoriesRepository.update(id, dto);
    if (!category) {
      throw new NotFoundException('Category not found');
    }

    return category;
  }

  async remove(id: string) {
    await this.findOne(id);
    await this.categoriesRepository.delete(id);
    return { success: true };
  }
}
