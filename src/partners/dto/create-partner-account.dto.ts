import { IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class CreatePartnerAccountDto {
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  fullName!: string;

  @IsString()
  @Matches(/^998\d{9}$/)
  phone!: string;
}
