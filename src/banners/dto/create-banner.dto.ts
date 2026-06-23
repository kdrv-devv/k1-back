export class CreateBannerDto {
  id?: string;
  title!: string;
  subtitle!: string;
  image!: string;
  link!: string;
  isActive?: boolean;
  position?: number;
}
