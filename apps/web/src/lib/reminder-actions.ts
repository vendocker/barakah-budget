'use server';

import { ReminderSettingsSchema, type UpdateReminderSettingsRequest } from '@barakah/shared';
import { revalidatePath } from 'next/cache';
import { serverRequest } from './server-api';

export async function saveReminderSettings(
  changes: UpdateReminderSettingsRequest,
): Promise<{ ok: boolean }> {
  const { ok } = await serverRequest('/me/reminders', ReminderSettingsSchema, {
    method: 'PATCH',
    body: changes,
  });
  // The zone decides which month every page opens.
  if (ok) revalidatePath('/', 'layout');
  return { ok };
}
