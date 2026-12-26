import { expect, test } from 'vitest';
import { formatReport, verify } from './supabase-verify.mjs';

const figure = (field, of, value) => ({ ledgerId: 'ledger-1', field, of, value });
const side = (expenses, tables = { expense: 2 }) => ({
  tables,
  figures: [
    figure('income', '2026-01-01', '4500029'),
    figure('expenses', '2026-01-01', expenses),
    figure('sector balance', 'sector-1', '-11'),
  ],
});

test('the same rows and figures are ok', () => {
  expect(verify(side('14956'), side('14956'))).toEqual({
    ok: true,
    tables: [{ name: 'expense', source: 2, target: 2 }],
    ledgers: [],
    checked: 3,
  });
});

test('an expense that is one paisa short fails, and names the ledger and the field', () => {
  const report = verify(side('14956'), side('14955'));
  expect(report.ok).toBe(false);
  expect(report.ledgers).toEqual([
    {
      ledgerId: 'ledger-1',
      field: 'expenses',
      of: '2026-01-01',
      source: '14956',
      target: '14955',
    },
  ]);
  expect(formatReport(report)).toMatch(/ledger-1.*expenses.*2026-01-01.*14956.*14955/);
});

test('a figure that only one side has fails, on either side', () => {
  const full = side('1');
  const less = { ...full, figures: full.figures.slice(1) };
  expect(verify(full, less).ledgers).toMatchObject([{ source: '4500029', target: 'missing' }]);
  expect(verify(less, full).ledgers).toMatchObject([{ source: 'missing', target: '4500029' }]);
});

test('a missing row fails, also when no figure shows it', () => {
  const report = verify(side('1', { verdict: 2 }), side('1', { verdict: 1 }));
  expect(report).toMatchObject({ ok: false, ledgers: [] });
  expect(formatReport(report)).toMatch(/verdict\s+2\s+1\s+DIFFERENT/);
});
