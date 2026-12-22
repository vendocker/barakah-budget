import { expect, test } from 'vitest';
import { selectChangedE2eSpecs } from './changed-specs.mjs';

test('selectChangedE2eSpecs keeps existing api e2e specs only', () => {
  const paths = [
    'apps\\api\\test\\a.e2e-spec.ts',
    'apps/api/test/gone.e2e-spec.ts',
    'apps/api/src/x.ts',
    'apps/web/test/b.e2e-spec.ts',
    'apps/api/test/a.e2e-spec.ts',
    'apps/api/test/nested/c.e2e-spec.ts',
  ];
  expect(selectChangedE2eSpecs(paths, (p) => !p.includes('gone'))).toEqual([
    'apps/api/test/a.e2e-spec.ts',
    'apps/api/test/nested/c.e2e-spec.ts',
  ]);
});

test('selectChangedE2eSpecs with no changes is empty', () => {
  expect(selectChangedE2eSpecs([], () => true)).toEqual([]);
});
