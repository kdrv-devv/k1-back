import { Body, Controller, Headers, Param, Post, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TelegramService } from '../services/telegram.service';

type TelegramWebhookUpdate = Parameters<TelegramService['handleWebhookUpdate']>[0];

@Controller('telegram')
export class TelegramController {
  constructor(
    private readonly configService: ConfigService,
    private readonly telegramService: TelegramService,
  ) {}

  @Post('webhook/:secret')
  handleWebhook(
    @Param('secret') secret: string,
    @Headers('x-telegram-bot-api-secret-token') secretHeader: string | undefined,
    @Body() update: TelegramWebhookUpdate,
  ) {
    const expectedSecret = this.configService
      .get<string>('TELEGRAM_WEBHOOK_SECRET')
      ?.trim();

    if (!expectedSecret || secret !== expectedSecret || secretHeader !== expectedSecret) {
      throw new UnauthorizedException('Invalid Telegram webhook secret');
    }

    return this.telegramService.handleWebhookUpdate(update);
  }
}
