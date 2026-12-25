import { z } from 'zod';

/** The last time a reminder can have: the job runs every five minutes, so later could miss the day. */
export const LAST_REMINDER_TIME = '23:50';

/** `HH:MM` in five-minute steps, up to 23:50. */
export const ReminderTimeSchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5][05]$/, { error: 'Use HH:MM in steps of five minutes' })
  .refine((time) => time <= LAST_REMINDER_TIME, { error: `At most ${LAST_REMINDER_TIME}` });

/** When and how someone is reminded to write down what they spent. */
export const ReminderSettingsSchema = z.object({
  remindersEnabled: z.boolean(),
  reminderTime: ReminderTimeSchema,
  /** IANA zone the time is in. */
  timezone: z.string().min(1).max(64),
  reminderEmail: z.boolean(),
  reminderPush: z.boolean(),
});
export type ReminderSettings = z.infer<typeof ReminderSettingsSchema>;

/** Body of PATCH /me/reminders: what is to change, at least one of them. */
export const UpdateReminderSettingsRequestSchema = ReminderSettingsSchema.partial().refine(
  (changes) => Object.keys(changes).length > 0,
  { error: 'Nothing to change' },
);
export type UpdateReminderSettingsRequest = z.infer<typeof UpdateReminderSettingsRequestSchema>;

/** The push services of Chrome, Firefox, Edge and Safari; a leading dot stands for any subdomain. */
const PUSH_SERVICES = [
  'fcm.googleapis.com',
  '.push.services.mozilla.com',
  '.notify.windows.com',
  '.push.apple.com',
];

function isPushService(address: string): boolean {
  const url = URL.canParse(address) ? new URL(address) : null;
  return (
    url?.protocol === 'https:' &&
    !url.port &&
    !url.username &&
    !url.password &&
    PUSH_SERVICES.some((s) => (s.startsWith('.') ? url.hostname.endsWith(s) : url.hostname === s))
  );
}

/**
 * Where a browser receives its pushes. The server sends requests there, so only the known push
 * services are accepted: anything else could be an address inside our own network.
 */
export const PushEndpointSchema = z
  .string()
  .max(2048)
  .refine(isPushService, { error: 'Not a known push service' })
  .transform((address) => new URL(address).href);

/** Body of POST /me/push-subscriptions: `PushSubscription.toJSON()` of the browser. */
export const PushSubscriptionRequestSchema = z.object({
  endpoint: PushEndpointSchema,
  /** Base64url: a public key of 65 bytes and a secret of 16. */
  keys: z.object({
    p256dh: z.string().regex(/^[\w-]{87}=?$/),
    auth: z.string().regex(/^[\w-]{22}(==)?$/),
  }),
});
export type PushSubscriptionRequest = z.infer<typeof PushSubscriptionRequestSchema>;

/** Body of DELETE /me/push-subscriptions. */
export const RemovePushSubscriptionRequestSchema = z.object({ endpoint: PushEndpointSchema });
export type RemovePushSubscriptionRequest = z.infer<typeof RemovePushSubscriptionRequestSchema>;

/** GET /config/push. The key is null when this server cannot send pushes. */
export const PushConfigSchema = z.object({ vapidPublicKey: z.string().nullable() });
export type PushConfig = z.infer<typeof PushConfigSchema>;
