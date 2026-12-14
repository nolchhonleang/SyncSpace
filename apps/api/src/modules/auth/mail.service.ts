import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer from 'nodemailer';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private transporter: nodemailer.Transporter | null = null;

  constructor(private readonly config: ConfigService) {
    const enabled = config.get<string>('EMAIL_ENABLED') === 'true';
    const host = config.get<string>('SMTP_HOST');
    if (enabled && host) {
      this.transporter = nodemailer.createTransport({
        host,
        port: Number(config.get('SMTP_PORT') ?? 587),
        secure: false,
        auth: config.get('SMTP_USER')
          ? {
              user: config.get<string>('SMTP_USER'),
              pass: config.get<string>('SMTP_PASS'),
            }
          : undefined,
      });
    }
  }

  async send(to: string, subject: string, html: string): Promise<void> {
    if (!this.transporter) {
      this.logger.log(`[email:dev] to=${to} subject=${subject}\n${html}`);
      return;
    }
    await this.transporter.sendMail({
      from: this.config.get<string>('SMTP_FROM') ?? 'noreply@syncspace.local',
      to,
      subject,
      html,
    });
  }
}
