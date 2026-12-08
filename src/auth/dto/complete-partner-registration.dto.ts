import { IsIn, IsString, Matches, MaxLength, MinLength } from 'class-validator';

export const PARTNER_REGIONS = [
  'Toshkent shahri',
  'Toshkent viloyati',
  'Andijon',
  'Buxoro',
  'Farg‘ona',
  'Jizzax',
  'Namangan',
  'Navoiy',
  'Qashqadaryo',
  'Qoraqalpog‘iston',
  'Samarqand',
  'Sirdaryo',
  'Surxondaryo',
  'Xorazm',
] as const;

export class CompletePartnerRegistrationDto {
  @IsString()
  @Matches(/^partner_reg_[a-f0-9]{64}$/)
  registrationToken!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(60)
  @Matches(/^[\p{L}\p{M}]+(?:[ '\u2018\u2019\u02bb\u02bc-][\p{L}\p{M}]+)*$/u)
  firstName!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(60)
  @Matches(/^[\p{L}\p{M}]+(?:[ '\u2018\u2019\u02bb\u02bc-][\p{L}\p{M}]+)*$/u)
  lastName!: string;

  @IsIn(PARTNER_REGIONS)
  region!: (typeof PARTNER_REGIONS)[number];
}
