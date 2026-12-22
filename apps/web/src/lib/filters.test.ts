import { describe, expect, test } from 'vitest';
import { filtersToQuery, parseTransactionFilters } from './filters';

const uuid = '6a1f2b9e-1c2d-4e5f-8a9b-0c1d2e3f4a5b';

describe('parseTransactionFilters', () => {
  test('keeps valid values and drops blanks', () => {
    expect(
      parseTransactionFilters({
        from: '2026-12-01',
        to: '',
        accountId: uuid,
        categoryId: undefined,
      }),
    ).toEqual({ filters: { from: '2026-12-01', accountId: uuid }, invalid: [] });
  });

  test('reports and drops invalid values instead of failing the page', () => {
    expect(
      parseTransactionFilters({ from: '2026-13-01', accountId: 'nope', cursor: ['a', 'b'] }),
    ).toEqual({ filters: {}, invalid: ['from', 'accountId', 'cursor'] });
  });

  test('drops a reversed date range', () => {
    expect(parseTransactionFilters({ from: '2026-12-10', to: '2026-12-01' })).toEqual({
      filters: { to: '2026-12-01' },
      invalid: ['from'],
    });
  });
});

test('filtersToQuery builds a stable query string', () => {
  expect(filtersToQuery({ to: '2026-12-31', from: '2026-12-01' }, { limit: 25 })).toBe(
    'from=2026-12-01&to=2026-12-31&limit=25',
  );
  expect(filtersToQuery({})).toBe('');
});
