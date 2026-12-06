import { IsString, MaxLength, MinLength } from 'class-validator';

export class CreatePartnerStreamDto {
  @IsString()
  @MinLength(1)
  productId!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name!: string;
}
