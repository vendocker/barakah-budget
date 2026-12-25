import { Logger } from '@nestjs/common';
import { SmsSender } from './sms-sender.js';

/** Development and tests: writes the message to the log instead of sending it. */
export class ConsoleSms extends SmsSender {
  private readonly logger = new Logger('SMS');
  private readonly last = new Map<string, string>();

  async send(to: string, text: string): Promise<void> {
    this.last.set(to, text);
    this.logger.log(`to ${to}: ${text}`);
  }

  /** The last message to a number, for tests. */
  lastTo(to: string): string | undefined {
    return this.last.get(to);
  }
}
