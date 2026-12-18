import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';
import type { Transporter } from 'nodemailer';
import { AppLoggerService } from '../../../common/utils/app-logger.service';

export interface SendMailOptions {
  to: string;
  subject: string;
  text: string;
  html: string;
}

@Injectable()
export class MailService {
  private transporter: Transporter | null = null;
  private readonly enabled: boolean;
  private readonly from: string;

  constructor(
    private readonly configService: ConfigService,
    private readonly logger: AppLoggerService,
  ) {
    this.enabled = this.configService.get<boolean>('mail.enabled') ?? false;
    this.from =
      this.configService.get<string>('mail.from') ??
      'Chorale EBA <no-reply@ebachorale.local>';

    if (this.enabled) {
      this.transporter = nodemailer.createTransport({
        host: this.configService.get<string>('mail.host'),
        port: this.configService.get<number>('mail.port') ?? 587,
        secure: this.configService.get<boolean>('mail.secure') ?? false,
        auth: {
          user: this.configService.get<string>('mail.user'),
          pass: this.configService.get<string>('mail.password'),
        },
      });
    }
  }

  async sendVerificationOtp(
    to: string,
    firstName: string,
    otpCode: string,
    ttlMinutes: number,
  ): Promise<void> {
    await this.send({
      to,
      subject: 'Chorale EBA — Code de vérification de votre adresse e-mail',
      text: `Bonjour ${firstName},\n\nVotre code de vérification est : ${otpCode}\nCe code est valable pendant ${ttlMinutes} minutes et à usage unique.\n\nSi vous n'êtes pas à l'origine de cette demande, ignorez cet e-mail.`,
      html: `<p>Bonjour <strong>${this.escapeHtml(firstName)}</strong>,</p><p>Votre code de vérification Chorale EBA est : <strong>${this.escapeHtml(otpCode)}</strong></p><p>Ce code expire dans ${ttlMinutes} minutes et est à usage unique.</p>`,
    });
  }

  async sendPasswordReset(
    to: string,
    firstName: string,
    resetToken: string,
    ttlMinutes: number,
  ): Promise<void> {
    await this.send({
      to,
      subject: 'Chorale EBA — Réinitialisation de votre mot de passe',
      text: `Bonjour ${firstName},\n\nUtilisez le jeton temporaire suivant pour réinitialiser votre mot de passe : ${resetToken}\nCe jeton expire dans ${ttlMinutes} minutes et est à usage unique.`,
      html: `<p>Bonjour <strong>${this.escapeHtml(firstName)}</strong>,</p><p>Utilisez le jeton temporaire suivant pour réinitialiser votre mot de passe :</p><p><code>${this.escapeHtml(resetToken)}</code></p><p>Ce jeton expire dans ${ttlMinutes} minutes et est à usage unique.</p>`,
    });
  }

  private async send(options: SendMailOptions): Promise<void> {
    if (!this.enabled || !this.transporter) {
      this.logger.log('Mail transport disabled; email dispatch skipped', {
        module: 'MailService',
        details: {
          subject: options.subject,
        },
      });
      return;
    }

    await this.transporter.sendMail({
      from: this.from,
      to: options.to,
      subject: options.subject,
      text: options.text,
      html: options.html,
    });
  }

  private escapeHtml(value: string): string {
    return value
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }
}
