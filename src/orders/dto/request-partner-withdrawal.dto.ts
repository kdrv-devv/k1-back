import { IsInt, Matches, Min } from 'class-validator';

export class RequestPartnerWithdrawalDto {
  @IsInt()
  @Min(1)
  amount!: number;

  @Matches(/^\d{16}$/)
  cardNumber!: string;
}
