import { IsString, Length, MaxLength, MinLength } from 'class-validator';

export class VerifyRegisterCodeDto {
  @IsString()
  @MinLength(9)
  @MaxLength(20)
  phone!: string;

  @IsString()
  @Length(4, 4)
  code!: string;
}
