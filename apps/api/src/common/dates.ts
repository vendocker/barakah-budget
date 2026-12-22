/** 'YYYY-MM-DD' to the Date Prisma stores in a DATE column (UTC midnight). */
export function fromDateOnly(date: string): Date {
  return new Date(`${date}T00:00:00.000Z`);
}

/** A DATE column value back to 'YYYY-MM-DD'. */
export function toDateOnly(date: Date): string {
  return date.toISOString().slice(0, 10);
}
