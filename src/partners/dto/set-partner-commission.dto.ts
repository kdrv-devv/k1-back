import { IsInt, Min } from 'class-validator';

export class SetPartnerCommissionDto {
  @IsInt()
  @Min(0)
  amount!: number;
}
