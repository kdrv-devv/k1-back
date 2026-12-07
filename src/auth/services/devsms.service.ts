import {
  BadGatewayException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import { request as httpsRequest } from 'node:https';

type DevSmsSendResponse = {
  success?: boolean;
  message?: string;
  data?: {
    id?: number | string;
    sms_id?: number | string;
    request_id?: string;
    provider_request_id?: string;
    status?: string;
    balance?: number;
  };
};

const DEVSMS_SEND_URL = 'https://devsms.uz/api/v1/sms';
const DEVSMS_REQUEST_TIMEOUT_MS = 10_000;
const DEVSMS_MAX_RESPONSE_BYTES = 1_000_000;

@Injectable()
export class DevSmsService {
  private readonly logger = new Logger(DevSmsService.name);

  constructor(private readonly configService: ConfigService) {}

  async sendVerificationCode(phone: string, code: string) {
    const token = this.configService.get<string>('DEVSMS_API_TOKEN')?.trim();
    if (!token) {
      throw new ServiceUnavailableException('SMS service is not configured');
    }

    const body = JSON.stringify({
      phone,
      message: this.buildVerificationMessage(code),
      from: this.configService.get<string>('DEVSMS_FROM')?.trim() || '4546',
      callback_url:
        this.configService.get<string>('DEVSMS_CALLBACK_URL')?.trim() ||
        undefined,
    });
    const headers = {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'Idempotency-Key': randomUUID(),
    };
    let response: Response;

    try {
      response = await fetch(DEVSMS_SEND_URL, {
        method: 'POST',
        headers,
        body,
        signal: AbortSignal.timeout(DEVSMS_REQUEST_TIMEOUT_MS),
      });
    } catch (error) {
      this.logger.warn(`DevSMS fetch failed, retrying via IPv4: ${this.getErrorMessage(error)}`);
      try {
        response = await this.sendViaIpv4(headers, body);
      } catch (retryError) {
        this.logger.error(`DevSMS IPv4 retry failed: ${this.getErrorMessage(retryError)}`);
        throw new BadGatewayException('SMS service request failed');
      }
    }

    if (!response.ok) {
      const body = await response.text().catch(() => '');
      this.logger.error(
        `DevSMS request failed with status ${response.status}: ${body}`,
      );
      throw new BadGatewayException('SMS service request failed');
    }

    const data = await response.json().catch(() => null) as DevSmsSendResponse | null;
    if (!data) {
      this.logger.error('DevSMS returned an invalid JSON response');
      throw new BadGatewayException('SMS service returned an invalid response');
    }
    if (!data.success) {
      this.logger.error(data.message ?? 'DevSMS rejected SMS request');
      throw new BadGatewayException('SMS service rejected request');
    }

    return {
      smsId: data.data?.id === undefined && data.data?.sms_id === undefined
        ? undefined : String(data.data.id ?? data.data.sms_id),
      requestId: data.data?.provider_request_id ?? data.data?.request_id,
      status: data.data?.status,
      balance: data.data?.balance,
    };
  }

  private buildVerificationMessage(code: string): string {
    return `MyService tizimi: K1SHOP xizmatiga kirish uchun tasdiqlash kodi: ${code}`;
  }

  private sendViaIpv4(headers: Record<string, string>, body: string): Promise<Response> {
    return new Promise((resolve, reject) => {
      const request = httpsRequest(DEVSMS_SEND_URL, {
        method: 'POST', headers, family: 4,
        signal: AbortSignal.timeout(DEVSMS_REQUEST_TIMEOUT_MS),
      }, (response) => {
        const chunks: Buffer[] = [];
        let bytes = 0;
        response.on('data', (chunk: Buffer) => {
          bytes += chunk.length;
          if (bytes > DEVSMS_MAX_RESPONSE_BYTES) {
            request.destroy(new Error('DevSMS response is too large'));
            return;
          }
          chunks.push(chunk);
        });
        response.on('end', () => resolve(new Response(Buffer.concat(chunks), {
          status: response.statusCode ?? 502,
        })));
        response.on('error', reject);
      });
      request.on('error', reject);
      request.end(body);
    });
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
