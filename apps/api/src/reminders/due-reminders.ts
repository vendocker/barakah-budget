import type { PrismaClient } from '../generated/prisma/client.js';
import type { DueRow } from './reminder-logic.js';

/**
 * Who to remind at `now` (dev-taki's `due_reminders`): reminders are on, the clock where they are
 * has reached their time, and they were not reminded yet on that date of theirs. Everyone has a
 * personal ledger, so someone who only views a household is reminded too. Push counts only with a
 * browser to send it to.
 */
export function dueReminders(
  prisma: Pick<PrismaClient, '$queryRaw'>,
  now: Date,
): Promise<DueRow[]> {
  const at = now.toISOString();
  // Prisma keeps `created_at` as UTC without a zone.
  return prisma.$queryRaw<DueRow[]>`
    WITH clock AS (
      SELECT id, ${at}::timestamptz AT TIME ZONE timezone AS local_time FROM "user"
      WHERE "remindersEnabled"
    ), window_24h AS (
      SELECT ${at}::timestamptz AT TIME ZONE 'UTC' AS until
    )
    SELECT u.id AS "userId", u.email, u.locale,
      EXISTS (
        SELECT 1 FROM expense e, window_24h w
        WHERE e.created_by = u.id AND e.created_at > w.until - interval '24 hours'
          AND e.created_at <= w.until
      ) OR EXISTS (
        SELECT 1 FROM plan_item i, window_24h w
        WHERE i.created_by = u.id AND i.created_at > w.until - interval '24 hours'
          AND i.created_at <= w.until
      ) AS "loggedRecently",
      u."reminderEmail" AS "wantEmail",
      u."reminderPush" AND EXISTS (
        SELECT 1 FROM push_subscription s WHERE s.user_id = u.id
      ) AS "wantPush",
      to_char(c.local_time, 'YYYY-MM-DD') AS "localDate"
    FROM "user" u JOIN clock c ON c.id = u.id
    WHERE c.local_time::time >= u."reminderTime"::time
      AND NOT EXISTS (
        SELECT 1 FROM reminder_log l
        WHERE l.user_id = u.id AND l.local_date = c.local_time::date
      )`;
}
