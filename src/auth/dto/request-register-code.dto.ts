import { IsString, MaxLength, MinLength } from 'class-validator';

export class RequestRegisterCodeDto {
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  fullName!: string;

  @IsString()
  @MinLength(9)
  @MaxLength(20)
  phone!: string;

  @IsString()
  @MinLength(6)
  @MaxLength(100)
  password!: string;
}
