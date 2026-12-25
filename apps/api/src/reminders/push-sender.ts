import https from 'node:https';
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

/** Longer than the job waits, so that the job decides what an answer that never came means. */
const TIMEOUT_MS = 15_000;
/** Shorter than the job waits: without a connection nothing was sent, so it can be tried again. */
const CONNECT_LIMIT_MS = 8_000;
/** A reminder is of use on the same evening only. */
const TTL_SECONDS = 4 * 60 * 60;

/** Gives up on a connection, name lookup and TLS included, that takes too long. */
class ConnectLimitAgent extends https.Agent {
  override createConnection(...args: Parameters<https.Agent['createConnection']>) {
    const socket = super.createConnection(...args);
    const limit = setTimeout(() => socket?.destroy(new Error('no connection')), CONNECT_LIMIT_MS);
    const stop = () => clearTimeout(limit);
    socket?.once('secureConnect', stop).once('close', stop);
    return socket;
  }
}

/** To the push service of the browser, signed with our VAPID keys. Follows no redirects. */
@Injectable()
export class WebPushSender extends PushSender {
  private readonly agent = new ConnectLimitAgent();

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
        // A newer one takes the place of one that still waits for the phone to come online.
        { timeout: TIMEOUT_MS, agent: this.agent, TTL: TTL_SECONDS, topic: 'reminder' },
      );
      return { ok: true, status: statusCode };
    } catch (e) {
      const { statusCode } = e as { statusCode?: number };
      return { ok: false, ...(statusCode ? { status: statusCode } : {}) };
    }
  }
}
