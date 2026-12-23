import type { Dictionary } from '@barakah/ui/i18n/dictionaries';

/** API messages are English; show the user's language when we know the sentence. */
export function translateApiMessage(message: string, t: Dictionary): string {
  return t.api[message] ?? message;
}

export function translateFieldErrors(
  errors: Record<string, string[]> | undefined,
  t: Dictionary,
): Record<string, string[]> | undefined {
  if (!errors) return errors;
  return Object.fromEntries(
    Object.entries(errors).map(([field, msgs]) => [
      field,
      msgs.map((m) => translateApiMessage(m, t)),
    ]),
  );
}

/** Names the app seeds (ledger "Personal", default categories). Names people type stay as typed. */
export function translateDataName(name: string, t: Dictionary): string {
  return t.data[name] ?? name;
}
