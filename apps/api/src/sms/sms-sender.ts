/** Sends text messages. Inject this; SMS_PROVIDER decides how they are sent. */
export abstract class SmsSender {
  /** `to` in E.164. */
  abstract send(to: string, text: string): Promise<void>;
}
