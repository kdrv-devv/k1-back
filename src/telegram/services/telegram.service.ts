import { Injectable } from '@nestjs/common';
import { SettingsRepository } from '../../settings/repositories/settings.repository';
import { Order } from '../../orders/schemas/order.schema';

@Injectable()
export class TelegramService {
  constructor(private readonly settingsRepository: SettingsRepository) {}

  async sendOrderNotification(order: Order): Promise<boolean> {
    const settings = await this.settingsRepository.findPublic();
    if (!settings?.telegramBotToken || !settings.telegramChatId) {
      return false;
    }

    const message = this.buildOrderMessage(order);
    const url = `https://api.telegram.org/bot${settings.telegramBotToken}/sendMessage`;

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: settings.telegramChatId,
        text: message,
        parse_mode: 'HTML',
        disable_web_page_preview: true,
      }),
    });

    return response.ok;
  }

  private buildOrderMessage(order: Order): string {
    const lines = [
      `<b>New Order #${order.orderNumber}</b>`,
      `Customer: ${order.customer.fullName}`,
      `Phone: ${order.customer.phone}`,
      `Total: ${order.totalAmount.toLocaleString()} UZS`,
      `Status: ${order.status}`,
      '',
      '<b>Items</b>',
      ...order.items.map(
        (item) =>
          `- ${item.title} x${item.quantity} = ${item.totalPrice.toLocaleString()} UZS`,
      ),
    ];

    if (order.deliveryInfo?.address) {
      lines.push('', `<b>Delivery</b>`, order.deliveryInfo.address);
    }

    return lines.join('\n');
  }
}
