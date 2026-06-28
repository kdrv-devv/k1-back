import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer, { type Transporter } from 'nodemailer';

@Injectable()
export class NewsletterEmailService {
  private transporter?: Transporter;

  constructor(private readonly configService: ConfigService) {}

  async send(payload: {
    to: string;
    subject: string;
    message: string;
  }): Promise<void> {
    if (!this.isConfigured()) {
      throw new ServiceUnavailableException('Email service is not configured');
    }

    const transporter = this.getTransporter();
    const from = this.configService.get<string>('SMTP_FROM')?.trim();

    if (!from) {
      throw new ServiceUnavailableException('Email service is not configured');
    }

    await transporter.sendMail({
      from,
      to: payload.to,
      subject: payload.subject,
      text: payload.message,
      html: this.toHtml(payload.message),
    });
  }

  isConfigured(): boolean {
    const from = this.configService.get<string>('SMTP_FROM')?.trim();
    const service = this.configService.get<string>('SMTP_SERVICE')?.trim();
    const host = this.configService.get<string>('SMTP_HOST')?.trim();
    const user = this.configService.get<string>('SMTP_USER')?.trim();
    const pass = this.configService.get<string>('SMTP_PASSWORD')?.trim();

    return Boolean(from && user && pass && (service || host));
  }

  private getTransporter(): Transporter {
    if (this.transporter) {
      return this.transporter;
    }

    const service = this.configService.get<string>('SMTP_SERVICE')?.trim();
    const host = this.configService.get<string>('SMTP_HOST')?.trim();
    const port = Number(this.configService.get<string>('SMTP_PORT') ?? 587);
    const user = this.configService.get<string>('SMTP_USER')?.trim();
    const pass = this.configService.get<string>('SMTP_PASSWORD')?.trim();

    if ((!service && !host) || !user || !pass) {
      throw new ServiceUnavailableException('Email service is not configured');
    }

    this.transporter = nodemailer.createTransport({
      ...(service ? { service } : { host }),
      port,
      secure: port === 465,
      auth: { user, pass },
    });

    return this.transporter;
  }

  private toHtml(message: string): string {
    return message
      .split('\n')
      .map((line) => `<p>${this.escapeHtml(line)}</p>`)
      .join('');
  }

  private escapeHtml(value: string): string {
    return value
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#039;');
  }
}
