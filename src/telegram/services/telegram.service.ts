import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SettingsRepository } from '../../settings/repositories/settings.repository';
import { UsersRepository } from '../../users/repositories/users.repository';
import { OrdersRepository } from '../../orders/repositories/orders.repository';
import { TelegramRepository } from '../repositories/telegram.repository';
import { Order, type OrderTelegramClaim } from '../../orders/schemas/order.schema';
import { ADMIN_PANEL_ROLES } from '../../shared/constants/user-roles';

type TelegramUpdate = {
  update_id: number;
  message?: TelegramMessage;
  callback_query?: TelegramCallbackQuery;
};

type TelegramMessage = {
  message_id: number;
  text?: string;
  chat: { id: number };
  from?: TelegramUser;
  contact?: {
    phone_number: string;
    user_id?: number;
    first_name?: string;
    last_name?: string;
  };
};

type TelegramCallbackQuery = {
  id: string;
  data?: string;
  from: TelegramUser;
  message?: {
    message_id: number;
    chat: { id: number };
  };
};

type TelegramUser = {
  id: number;
  username?: string;
  first_name?: string;
  last_name?: string;
};

type TelegramApiResponse<T> = {
  ok: boolean;
  result: T;
};

const POLL_INTERVAL_MS = 5_000;
const TELEGRAM_REQUEST_TIMEOUT_MS = 10_000;
const TELEGRAM_ALLOWED_UPDATES = ['message', 'callback_query'] as const;
type TelegramUpdatesMode = 'polling' | 'webhook' | 'disabled';

@Injectable()
export class TelegramService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(TelegramService.name);
  private pollingTimer?: NodeJS.Timeout;
  private isPolling = false;

  constructor(
    private readonly configService: ConfigService,
    private readonly settingsRepository: SettingsRepository,
    private readonly usersRepository: UsersRepository,
    private readonly ordersRepository: OrdersRepository,
    private readonly telegramRepository: TelegramRepository,
  ) {}

  async onModuleInit(): Promise<void> {
    const mode = this.resolveUpdatesMode();
    if (mode === 'disabled') {
      this.logger.warn('Telegram updates are disabled');
      return;
    }

    const token = await this.resolveBotToken();
    if (!token) {
      this.logger.warn('Telegram bot token is not configured');
      return;
    }

    if (mode === 'webhook') {
      await this.configureWebhook(token);
      return;
    }

    void this.pollUpdates();
    this.pollingTimer = setInterval(() => {
      void this.pollUpdates();
    }, POLL_INTERVAL_MS);
  }

  onModuleDestroy(): void {
    if (this.pollingTimer) {
      clearInterval(this.pollingTimer);
    }
  }

  async sendOrderNotification(order: Order): Promise<boolean> {
    const token = await this.resolveBotToken();
    if (!token) {
      return false;
    }

    const recipients = await this.telegramRepository.findActiveRecipients();
    if (recipients.length === 0) {
      return false;
    }

    const message = this.buildOrderMessage(order);
    const results = await Promise.allSettled(
      recipients.map((recipient) =>
        this.telegramRequest(token, 'sendMessage', {
          chat_id: recipient.chatId,
          text: message,
          parse_mode: 'HTML',
          disable_web_page_preview: true,
          reply_markup: {
            inline_keyboard: [
              [
                {
                  text: "Bog'landim",
                  callback_data: `claim_order:${order.id}`,
                },
              ],
            ],
          },
        }),
      ),
    );

    return results.some(
      (result) => result.status === 'fulfilled' && Boolean(result.value),
    );
  }

  async handleWebhookUpdate(update: TelegramUpdate): Promise<{ success: true }> {
    try {
      await this.handleUpdate(update);
    } catch (error) {
      this.logger.warn(`Telegram webhook handling failed: ${this.getErrorMessage(error)}`);
    }

    return { success: true };
  }

  private async pollUpdates(): Promise<void> {
    if (this.isPolling) {
      return;
    }

    const token = await this.resolveBotToken();
    if (!token) {
      return;
    }

    this.isPolling = true;

    try {
      const lastUpdateId = await this.telegramRepository.getLastUpdateId();
      const response = await this.telegramRequest<TelegramUpdate[]>(
        token,
        'getUpdates',
        {
          offset: lastUpdateId > 0 ? lastUpdateId + 1 : undefined,
          limit: 20,
          timeout: 0,
          allowed_updates: TELEGRAM_ALLOWED_UPDATES,
        },
      );

      const updates = response ?? [];
      if (updates.length === 0) {
        return;
      }

      for (const update of updates) {
        await this.handleUpdate(update);
      }

      await this.telegramRepository.saveLastUpdateId(
        updates[updates.length - 1]?.update_id ?? lastUpdateId,
      );
    } catch (error) {
      this.logger.warn(`Telegram polling failed: ${this.getErrorMessage(error)}`);
    } finally {
      this.isPolling = false;
    }
  }

  private async handleUpdate(update: TelegramUpdate): Promise<void> {
    if (update.message?.text?.startsWith('/start')) {
      await this.handleStart(update.message);
      return;
    }

    if (update.message?.contact) {
      await this.handleContact(update.message);
      return;
    }

    if (update.callback_query?.data?.startsWith('claim_order:')) {
      await this.handleClaim(update.callback_query);
    }
  }

  private async handleStart(message: TelegramMessage): Promise<void> {
    const token = await this.resolveBotToken();
    if (!token) {
      return;
    }

    await this.telegramRequest(token, 'sendMessage', {
      chat_id: message.chat.id,
      text:
        "Admin buyurtma bildirishnomalarini olish uchun telefon raqamingizni yuboring.",
      reply_markup: {
        keyboard: [
          [
            {
              text: 'Telefon raqamni yuborish',
              request_contact: true,
            },
          ],
        ],
        resize_keyboard: true,
        one_time_keyboard: true,
      },
    });
  }

  private async handleContact(message: TelegramMessage): Promise<void> {
    const token = await this.resolveBotToken();
    if (!token || !message.from || !message.contact) {
      return;
    }

    if (message.contact.user_id && message.contact.user_id !== message.from.id) {
      await this.telegramRequest(token, 'sendMessage', {
        chat_id: message.chat.id,
        text: 'Faqat o`zingizning telefon raqamingizni yuborishingiz mumkin.',
      });
      return;
    }

    const user = await this.findAdminUserByPhone(message.contact.phone_number);
    if (!user || !ADMIN_PANEL_ROLES.includes(user.role) || user.isBlocked) {
      await this.telegramRequest(token, 'sendMessage', {
        chat_id: message.chat.id,
        text: 'Bu telefon raqam admin panel foydalanuvchisiga bog`lanmagan.',
      });
      return;
    }

    await this.telegramRepository.upsertSubscriber({
      telegramUserId: String(message.from.id),
      chatId: String(message.chat.id),
      username: message.from.username,
      firstName: message.from.first_name,
      lastName: message.from.last_name,
      userId: user.id,
      fullName: user.fullName,
      phone: user.phone,
      role: user.role,
    });

    await this.telegramRequest(token, 'sendMessage', {
      chat_id: message.chat.id,
      text: `Ulandingiz: ${this.escapeText(user.fullName)}. Endi yangi buyurtmalar shu botga keladi.`,
      reply_markup: {
        remove_keyboard: true,
      },
    });
  }

  private async handleClaim(query: TelegramCallbackQuery): Promise<void> {
    const token = await this.resolveBotToken();
    if (!token) {
      return;
    }

    const orderId = query.data?.split(':')[1];
    if (!orderId) {
      await this.answerCallbackQuery(token, query.id, 'Buyurtma topilmadi.');
      return;
    }

    const subscriber = await this.telegramRepository.findByTelegramUserId(
      String(query.from.id),
    );
    if (!subscriber || !subscriber.isActive) {
      await this.answerCallbackQuery(
        token,
        query.id,
        'Avval botni telefon raqamingiz bilan bog`lang.',
        true,
      );
      return;
    }

    const order = await this.ordersRepository.findById(orderId);
    if (!order) {
      await this.answerCallbackQuery(token, query.id, 'Buyurtma topilmadi.', true);
      return;
    }

    const existingClaim = order.telegramClaim;
    if (existingClaim?.adminUserId === subscriber.userId) {
      await this.answerCallbackQuery(
        token,
        query.id,
        'Bu buyurtma allaqachon sizga biriktirilgan.',
      );
      return;
    }

    if (existingClaim) {
      await this.answerCallbackQuery(
        token,
        query.id,
        `${existingClaim.adminFullName} allaqachon bog'langan.`,
        true,
      );
      return;
    }

    const claim: OrderTelegramClaim = {
      adminUserId: subscriber.userId,
      adminFullName: subscriber.fullName,
      adminPhone: subscriber.phone,
      adminRole: subscriber.role,
      telegramChatId: subscriber.chatId,
      telegramUserId: subscriber.telegramUserId,
      telegramUsername: subscriber.username ?? '',
      claimedAt: new Date(),
    };

    const claimedOrder = await this.ordersRepository.claimTelegramContact(
      orderId,
      claim,
    );

    if (!claimedOrder) {
      const latestOrder = await this.ordersRepository.findById(orderId);
      const latestClaimName =
        latestOrder?.telegramClaim?.adminFullName ?? 'Boshqa admin';
      await this.answerCallbackQuery(
        token,
        query.id,
        `${latestClaimName} allaqachon bog'langan.`,
        true,
      );
      return;
    }

    await this.telegramRepository.markOrderClaimed(subscriber.telegramUserId);
    await this.telegramRepository.touchInteraction(subscriber.telegramUserId);
    await this.answerCallbackQuery(
      token,
      query.id,
      'Buyurtma sizga biriktirildi.',
    );

    if (query.message) {
      await this.telegramRequest(token, 'editMessageText', {
        chat_id: query.message.chat.id,
        message_id: query.message.message_id,
        text: this.buildOrderMessage(claimedOrder),
        parse_mode: 'HTML',
        disable_web_page_preview: true,
      });
    }
  }

  private async answerCallbackQuery(
    token: string,
    callbackQueryId: string,
    text: string,
    showAlert = false,
  ): Promise<void> {
    await this.telegramRequest(token, 'answerCallbackQuery', {
      callback_query_id: callbackQueryId,
      text,
      show_alert: showAlert,
    });
  }

  private buildOrderMessage(order: Order): string {
    const lines = [
      `<b>Yangi buyurtma #${this.escapeText(order.orderNumber)}</b>`,
      `Mijoz: ${this.escapeText(order.customer.fullName)}`,
      `Telefon: ${this.escapeText(order.customer.phone)}`,
      `Jami: ${order.totalAmount.toLocaleString('uz-UZ')} UZS`,
      `Status: ${this.escapeText(order.status)}`,
      '',
      '<b>Mahsulotlar</b>',
      ...order.items.map(
        (item) =>
          `- ${this.escapeText(item.title)} x${item.quantity} = ${item.totalPrice.toLocaleString('uz-UZ')} UZS`,
      ),
    ];

    if (order.deliveryInfo?.address || order.deliveryInfo?.city || order.deliveryInfo?.note) {
      lines.push('', '<b>Yetkazib berish</b>');
      if (order.deliveryInfo.city) {
        lines.push(`Shahar: ${this.escapeText(order.deliveryInfo.city)}`);
      }
      if (order.deliveryInfo.address) {
        lines.push(`Manzil: ${this.escapeText(order.deliveryInfo.address)}`);
      }
      if (order.deliveryInfo.note) {
        lines.push(`Izoh: ${this.escapeText(order.deliveryInfo.note)}`);
      }
    }

    if (order.telegramClaim) {
      lines.push(
        '',
        `<b>Bog'langan admin</b>`,
        `${this.escapeText(order.telegramClaim.adminFullName)} • ${this.escapeText(order.telegramClaim.adminPhone)}`,
      );
    }

    return lines.join('\n');
  }

  private async resolveBotToken(): Promise<string> {
    const envToken = this.configService.get<string>('TELEGRAM_BOT_TOKEN')?.trim();
    if (envToken) {
      return envToken;
    }

    const settings = await this.settingsRepository.findAdmin();
    return settings?.telegramBotToken?.trim() ?? '';
  }

  private resolveUpdatesMode(): TelegramUpdatesMode {
    const mode = this.configService
      .get<string>('TELEGRAM_UPDATES_MODE')
      ?.trim()
      .toLowerCase();

    if (mode === 'webhook' || mode === 'polling' || mode === 'disabled') {
      return mode;
    }

    if (this.configService.get<string>('TELEGRAM_POLLING_ENABLED') === 'false') {
      return 'disabled';
    }

    return 'polling';
  }

  private async configureWebhook(token: string): Promise<void> {
    const webhookUrl = this.configService.get<string>('TELEGRAM_WEBHOOK_URL')?.trim();
    const webhookSecret = this.configService
      .get<string>('TELEGRAM_WEBHOOK_SECRET')
      ?.trim();

    if (!webhookUrl || !webhookSecret) {
      this.logger.warn(
        'Telegram webhook mode requires TELEGRAM_WEBHOOK_URL and TELEGRAM_WEBHOOK_SECRET',
      );
      return;
    }

    const result = await this.telegramRequest<boolean>(token, 'setWebhook', {
      url: webhookUrl,
      secret_token: webhookSecret,
      allowed_updates: TELEGRAM_ALLOWED_UPDATES,
      drop_pending_updates: false,
    }).catch((error: unknown) => {
      this.logger.warn(`Telegram webhook setup failed: ${this.getErrorMessage(error)}`);
      return null;
    });

    if (result) {
      this.logger.log('Telegram webhook configured');
    }
  }

  private async findAdminUserByPhone(phoneInput: string) {
    const normalizedPhone = this.normalizePhone(phoneInput);
    return (
      (await this.usersRepository.findByPhone(normalizedPhone)) ??
      (await this.usersRepository.findByPhone(`+${normalizedPhone}`)) ??
      (await this.usersRepository.findByPhone(phoneInput.trim()))
    );
  }

  private normalizePhone(phone: string): string {
    const digits = phone.replace(/\D/g, '');

    if (digits.length === 9) {
      return `998${digits}`;
    }

    if (digits.length === 10 && digits.startsWith('0')) {
      return `998${digits.slice(1)}`;
    }

    return digits;
  }

  private escapeText(value: string): string {
    return value
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  private async telegramRequest<T>(
    token: string,
    method: string,
    payload: Record<string, unknown>,
  ): Promise<T | null> {
    const response = await fetch(
      `https://api.telegram.org/bot${token}/${method}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(TELEGRAM_REQUEST_TIMEOUT_MS),
      },
    );

    if (!response.ok) {
      const body = await response.text();
      this.logger.warn(`Telegram ${method} failed: ${body}`);
      return null;
    }

    const data = (await response.json()) as TelegramApiResponse<T>;
    return data.result ?? null;
  }

  private getErrorMessage(error: unknown): string {
    if (error instanceof Error) {
      return error.message;
    }

    return 'Unknown error';
  }
}
