import { IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class CreatePartnerOrderDto {
  @IsString()
  @MinLength(1)
  productId!: string;

  @IsString()
  @MinLength(8)
  @MaxLength(30)
  streamCode!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(100)
  fullName!: string;

  @IsString()
  @Matches(/^\+?998\d{9}$/)
  phone!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(100)
  region!: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  address?: string;
}
