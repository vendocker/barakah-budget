/** English wording for a runway length. Bangla words it in its own dictionary. */
export function formatRunway(months: number, days: number): string {
  const part = (n: number, unit: string) =>
    `${n.toLocaleString('en-US')} ${unit}${n === 1 ? '' : 's'}`;
  if (months === 0 && days === 0) return 'Less than a day';
  if (months === 0) return part(days, 'day');
  if (days === 0) return part(months, 'month');
  return `${part(months, 'month')}, ${part(days, 'day')}`;
}
