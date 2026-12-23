import { redirect } from 'next/navigation';

/** A ledger opens on its plan, keeping the month. */
export default async function LedgerIndex({
  params,
  searchParams,
}: {
  params: Promise<{ kind: string }>;
  searchParams: Promise<{ m?: string | string[] }>;
}) {
  const [{ kind }, { m }] = await Promise.all([params, searchParams]);
  const search = typeof m === 'string' ? `?m=${encodeURIComponent(m)}` : '';
  redirect(`/ledger/${encodeURIComponent(kind)}/plan${search}`);
}
