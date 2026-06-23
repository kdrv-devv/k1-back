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
}
