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

const DEVSMS_BASE_URL = 'https://devsms.uz/api';
const DEVSMS_REQUEST_TIMEOUT_MS = 10_000;

@Injectable()
export class DevSmsService {
  private readonly logger = new Logger(DevSmsService.name);

  constructor(private readonly configService: ConfigService) {}

  async sendVerificationCode(phone: string, code: string) {
    const token = this.configService.get<string>('DEVSMS_API_TOKEN')?.trim();
    if (!token) {
      throw new ServiceUnavailableException('SMS service is not configured');
    }

    let response: Response;

    try {
      response = await fetch(`${DEVSMS_BASE_URL}/send_sms.php`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          phone,
          message: this.buildVerificationMessage(code),
          from: this.configService.get<string>('DEVSMS_FROM')?.trim() || '4546',
          callback_url:
            this.configService.get<string>('DEVSMS_CALLBACK_URL')?.trim() ||
            undefined,
        }),
        signal: AbortSignal.timeout(DEVSMS_REQUEST_TIMEOUT_MS),
      });
    } catch (error) {
      this.logger.error(
        `DevSMS request failed: ${this.getErrorMessage(error)}`,
      );
      throw new BadGatewayException('SMS service request failed');
    }

    if (!response.ok) {
      const body = await response.text().catch(() => '');
      this.logger.error(
        `DevSMS request failed with status ${response.status}: ${body}`,
      );
      throw new BadGatewayException('SMS service request failed');
    }

    const data = (await response.json()) as DevSmsSendResponse;
    if (!data.success) {
      this.logger.error(data.message ?? 'DevSMS rejected SMS request');
      throw new BadGatewayException('SMS service rejected request');
    }

    return {
      smsId:
        data.data?.sms_id === undefined ? undefined : String(data.data.sms_id),
      requestId: data.data?.request_id,
      status: data.data?.status,
      balance: data.data?.balance,
    };
  }

  private buildVerificationMessage(code: string): string {
    return `MyService tizimi: K1SHOP xizmatiga kirish uchun tasdiqlash kodi: ${code}`;
  }

  private getErrorMessage(error: unknown): string {
    if (error instanceof Error) {
      const cause = error.cause;
      if (cause instanceof Error) {
        const code = 'code' in cause && typeof cause.code === 'string' ? `${cause.code}: ` : '';
        return `${error.message} (${code}${cause.message})`;
      }
      return error.message;
    }

    return 'Unknown error';
  }
}
