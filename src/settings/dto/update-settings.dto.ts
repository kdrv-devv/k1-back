export class UpdateSettingsDto {
  telegramBotToken?: string;
  telegramChatId?: string;
  contactPhone?: string;
  contactEmail?: string;
  address?: string;
  socialLinks?: {
    telegram?: string;
    instagram?: string;
    youtube?: string;
  };
  promotion?: {
    enabled?: boolean;
    title?: string;
    description?: string;
    image?: string;
    discountLabel?: string;
  };
  newsletter?: {
    title?: string;
    description?: string;
  };
}
