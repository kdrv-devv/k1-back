import {
  BadGatewayException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

type DevSmsSendResponse = {
  success?: boolean;
  message?: string;
  data?: {
    sms_id?: number | string;
    request_id?: string;
    status?: string;
    balance?: number;
  };
};

@Injectable()
export class DevSmsService {
  private readonly logger = new Logger(DevSmsService.name);
  private readonly baseUrl = 'https://devsms.uz/api';

  constructor(private readonly configService: ConfigService) {}

  async sendVerificationCode(phone: string, code: string) {
    const token = this.configService.get<string>('DEVSMS_API_TOKEN')?.trim();
    if (!token) {
      throw new ServiceUnavailableException('SMS service is not configured');
    }

    const response = await fetch(`${this.baseUrl}/send_sms.php`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        phone,
        from: this.configService.get<string>('DEVSMS_FROM')?.trim() || '4546',
        callback_url:
          this.configService.get<string>('DEVSMS_CALLBACK_URL')?.trim() ||
          undefined,
        message: `K1 Shop platformasida ro'yxatdan o'tish uchun tasdiqlash kodi: ${code}`,
      }),
    });

    if (!response.ok) {
      this.logger.error(`DevSMS request failed with status ${response.status}`);
      throw new BadGatewayException('SMS service request failed');
    }

    const data = (await response.json()) as DevSmsSendResponse;
    if (!data.success) {
      this.logger.error(data.message ?? 'DevSMS rejected SMS request');
      throw new BadGatewayException('SMS service rejected request');
    }

    return {
      smsId: data.data?.sms_id === undefined ? undefined : String(data.data.sms_id),
      requestId: data.data?.request_id,
      status: data.data?.status,
      balance: data.data?.balance,
    };
  }
}
