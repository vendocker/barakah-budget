import { lineTotal, MAX_AMOUNT_MINOR, parseAmount } from '@barakah/shared';

export type AmountProblem = 'quantity' | 'price';

/** What someone typed as the quantity and the price of one, in Bangla or English digits. */
export function readAmounts(
  quantity: string,
  price: string,
):
  | { ok: true; quantity: string; unitPriceMinor: number; total: number }
  | { ok: false; problem: AmountProblem } {
  const q = parseAmount(quantity);
  if (!q.ok || q.value === 0) return { ok: false, problem: 'quantity' };
  const p = parseAmount(price);
  if (!p.ok) return { ok: false, problem: 'price' };
  // `parseAmount` counts in hundredths.
  const amount = String(q.value / 100);
  const total = lineTotal(amount, p.value);
  if (total > MAX_AMOUNT_MINOR) return { ok: false, problem: 'price' };
  return { ok: true, quantity: amount, unitPriceMinor: p.value, total };
}

/** "1.5" -> "১.৫" */
export const formatQuantity = (quantity: string, locale: 'bn' | 'en'): string =>
  new Intl.NumberFormat(locale === 'bn' ? 'bn-BD' : 'en-BD', {
    maximumFractionDigits: 20,
  }).format(Number(quantity));
