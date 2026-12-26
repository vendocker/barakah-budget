/** Compares the copy with its source, figure by figure. Both databases do their own sums. */
import { ORDER } from './supabase-mapping.mjs';

/**
 * What both sides add up, in paisa: `minor` makes them from a column. Dates and sums become text,
 * so nothing passes through a JavaScript number.
 */
const figuresSql = (t, minor) => `
  SELECT ledger_id::text AS "ledgerId", field, "of", trim_scale(value)::text AS value FROM (
    SELECT ledger_id, 'saving goal' AS field, month::text AS "of", ${minor('saving_goal')}::numeric AS value
      FROM ${t.months}
    UNION ALL SELECT ledger_id, 'income', month::text, sum(${minor('amount')})
      FROM ${t.incomeLines} GROUP BY 1, 3
    UNION ALL SELECT ledger_id, 'plan', month::text, sum(quantity * ${minor('unit_price')})
      FROM ${t.planItems} GROUP BY 1, 3
    UNION ALL SELECT ledger_id, 'expenses', date_trunc('month', spent_on)::date::text, sum(${minor('amount')})
      FROM ${t.expenses} GROUP BY 1, 3
    UNION ALL SELECT from_ledger_id, 'transfers out', date_trunc('month', transferred_on)::date::text, sum(${minor('amount')})
      FROM ${t.transfers} GROUP BY 1, 3
    UNION ALL SELECT to_ledger_id, 'transfers in', date_trunc('month', transferred_on)::date::text, sum(${minor('amount')})
      FROM ${t.transfers} GROUP BY 1, 3
    UNION ALL SELECT s.ledger_id, 'sector balance', s.id::text, coalesce(sum(${minor('e.amount')}), 0)
      FROM ${t.sectors} s LEFT JOIN ${t.entries} e ON e.sector_id = s.id GROUP BY 1, 3
  ) figures`;

export const SOURCE_FIGURES = figuresSql(
  {
    months: 'public.months',
    incomeLines: 'public.income_lines',
    planItems: 'public.plan_items',
    expenses: 'public.expenses',
    transfers: 'public.transfers',
    sectors: 'public.savings_sectors',
    entries: 'public.sector_entries',
  },
  (column) => `round(${column} * 100)`,
);

const TARGET_FIGURES = figuresSql(
  {
    months: 'month',
    incomeLines: 'income_line',
    planItems: 'plan_item',
    expenses: 'expense',
    transfers: 'transfer',
    sectors: 'savings_sector',
    entries: 'sector_entry',
  },
  (column) => `${column}_minor`,
);

const TARGET_COUNTS = ORDER.map(
  (t) => `SELECT '${t}' AS name, count(*)::int AS n FROM "${t}"`,
).join(' UNION ALL ');

/** Rows per table and figures per ledger of this app's database. */
export async function readTarget(client) {
  const counts = await client.query(TARGET_COUNTS);
  const { rows: figures } = await client.query(TARGET_FIGURES);
  return { tables: Object.fromEntries(counts.rows.map(({ name, n }) => [name, n])), figures };
}

/** @returns what differs; `checked` is how many figures were compared. */
export function verify(source, target) {
  const tables = Object.entries(source.tables).map(([name, n]) => ({
    name,
    source: n,
    target: target.tables[name] ?? 0,
  }));

  const keyOf = (f) => `${f.ledgerId}|${f.field}|${f.of}`;
  const both = new Map();
  for (const [side, { figures }] of Object.entries({ source, target })) {
    for (const { value, ...figure } of figures) {
      const key = keyOf(figure);
      const known = both.get(key) ?? { ...figure, source: 'missing', target: 'missing' };
      both.set(key, { ...known, [side]: value });
    }
  }
  const ledgers = [...both.values()].filter((f) => f.source !== f.target);
  const ok = ledgers.length === 0 && tables.every((t) => t.source === t.target);
  return { ok, tables, ledgers, checked: both.size };
}

/** The report as a table for people. */
export function formatReport({ ok, tables, ledgers, checked }) {
  const line = (name, source, target, note = '') =>
    `${name.padEnd(20)}${String(source).padStart(8)}${String(target).padStart(8)}  ${note}`.trimEnd();
  const lines = [
    line('Rows', 'source', 'target'),
    ...tables.map((t) =>
      line(t.name, t.source, t.target, t.source === t.target ? '' : 'DIFFERENT'),
    ),
    '',
    ...ledgers.map(
      (f) =>
        `DIFFERENT ledger ${f.ledgerId}: ${f.field} of ${f.of}, ${f.source} -> ${f.target} paisa`,
    ),
    ok
      ? `Everything agrees: ${tables.length} tables and ${checked} figures.`
      : `The copy is not right: ${ledgers.length} of ${checked} figures differ.`,
  ];
  return lines.join('\n');
}
