/** English wording for a runway, e.g. '3 months, 12 days'. */
export function formatRunway(months: number, days: number): string {
  const part = (n: number, unit: string) =>
    `${n.toLocaleString('en-US')} ${unit}${n === 1 ? '' : 's'}`;
  if (months === 0 && days === 0) return 'Less than a day';
  if (months === 0) return part(days, 'day');
  if (days === 0) return part(months, 'month');
  return `${part(months, 'month')}, ${part(days, 'day')}`;
}
