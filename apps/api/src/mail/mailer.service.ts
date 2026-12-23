import { Inject, Injectable } from '@nestjs/common';
import { createTransport } from 'nodemailer';
import { API_ENV } from '../config/config.module.js';
import type { ApiEnv } from '../config/env.schema.js';

export interface Mail {
  to: string;
  subject: string;
  text: string;
  html: string;
}

/** Sends mail. Inject this; the module decides how it is sent. */
export abstract class Mailer {
  abstract send(mail: Mail): Promise<void>;
}

/** Over SMTP, to the server in SMTP_URL (Mailpit in development). */
@Injectable()
export class SmtpMailer extends Mailer {
  private readonly transport;

  constructor(@Inject(API_ENV) private readonly env: ApiEnv) {
    super();
    this.transport = createTransport(env.SMTP_URL);
  }

  async send(mail: Mail): Promise<void> {
    await this.transport.sendMail({ from: this.env.MAIL_FROM, ...mail });
  }
}
