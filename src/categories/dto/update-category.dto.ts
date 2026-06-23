export class UpdateCategoryDto {
  name?: string;
  slug?: string;
  icon?: string;
  parentId?: string;
  isActive?: boolean;
  sortOrder?: number;
}
