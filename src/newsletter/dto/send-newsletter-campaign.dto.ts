import { IsString, MinLength } from 'class-validator';

export class SendNewsletterCampaignDto {
  @IsString()
  @MinLength(3)
  subject!: string;

  @IsString()
  @MinLength(10)
  message!: string;
}
