export class CreateCategoryDto {
  id?: string;
  name!: string;
  slug?: string;
  icon?: string;
  parentId?: string;
  isActive?: boolean;
  sortOrder?: number;
}
