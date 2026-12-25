import { Inject, Injectable } from '@nestjs/common';
import { sendNotification, setVapidDetails } from 'web-push';
import { API_ENV } from '../config/config.module.js';
import type { ApiEnv } from '../config/env.schema.js';

/** A browser to send to, as it was saved. */
export interface PushTarget {
  endpoint: string;
  p256dh: string;
  auth: string;
}
/** What the service worker (apps/web/public/sw.js) shows, and where a tap leads. */
export interface PushPayload {
  title: string;
  body: string;
  url: '/';
}
export interface PushResult {
  ok: boolean;
  /** What the push service answered, if it did. */
  status?: number;
}

/** Sends push notifications. Inject this; the module decides how they are sent. */
export abstract class PushSender {
  abstract send(sub: PushTarget, payload: PushPayload): Promise<PushResult>;
}

const TIMEOUT_MS = 10_000;

/** To the push service of the browser, signed with our VAPID keys. Follows no redirects. */
@Injectable()
export class WebPushSender extends PushSender {
  constructor(@Inject(API_ENV) env: ApiEnv) {
    super();
    // Refuses keys that are not real ones, so that a typing mistake shows when the API starts.
    if (env.VAPID_SUBJECT && env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY) {
      setVapidDetails(env.VAPID_SUBJECT, env.VAPID_PUBLIC_KEY, env.VAPID_PRIVATE_KEY);
    }
  }

  async send({ endpoint, p256dh, auth }: PushTarget, payload: PushPayload): Promise<PushResult> {
    try {
      const { statusCode } = await sendNotification(
        { endpoint, keys: { p256dh, auth } },
        JSON.stringify(payload),
        { timeout: TIMEOUT_MS },
      );
      return { ok: true, status: statusCode };
    } catch (e) {
      const { statusCode } = e as { statusCode?: number };
      return { ok: false, ...(statusCode ? { status: statusCode } : {}) };
    }
  }
}
