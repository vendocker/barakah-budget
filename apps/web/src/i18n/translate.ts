import type { Dictionary } from '@barakah/ui/i18n/dictionaries';

/** API messages are English; show the user's language when we know the sentence. */
export function translateApiMessage(message: string, t: Dictionary): string {
  return t.api[message] ?? message;
}
