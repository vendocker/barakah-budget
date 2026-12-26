import { MonthKeySchema, MonthViewSchema, type Sector, SectorSchema } from '@barakah/shared';
import type { z } from 'zod';
import { browserApi } from './browser-api';

/** Null when it could not be read. */
async function read<S extends z.ZodType>(path: string, schema: S): Promise<z.output<S> | null> {
  const res = await browserApi(path, schema);
  return res.ok ? (res.data as z.output<S>) : null;
}
const ledger = (ledgerId: string) => `/ledgers/${encodeURIComponent(ledgerId)}`;

/** The months of a ledger that were opened. */
export const getMonths = (ledgerId: string): Promise<string[] | null> =>
  read(`${ledger(ledgerId)}/months`, MonthKeySchema.array());

export const getClosedMonths = (ledgerId: string): Promise<string[] | null> =>
  read(`${ledger(ledgerId)}/month-closes`, MonthKeySchema.array());

export const getSectors = (ledgerId: string): Promise<Sector[] | null> =>
  read(`${ledger(ledgerId)}/sectors`, SectorSchema.array());

/** What was saved in a month, in paisa; below zero for a loss. */
export async function getSaved(ledgerId: string, month: string): Promise<number | null> {
  const view = await read(`${ledger(ledgerId)}/months/${month}`, MonthViewSchema);
  return view && view.status.saved;
}
