import type { SectorKind } from '@barakah/shared';
import { dictionaries } from '@barakah/ui/i18n/dictionaries';
import { expect, it } from 'vitest';
import { hasSeededName, sectorDisplayName } from './sector-name';

const { bn, en } = dictionaries;

// dev-taki's sectorName.test.ts compares the names with its migration; here the API's e2e test does.
const sector = (kind: SectorKind, name: string) => ({ kind, name });

it('shows a default sector in the language of the reader', () => {
  const emergency = sector('emergency', 'জরুরি তহবিল');
  expect(sectorDisplayName(emergency, en)).toBe('Emergency fund');
  expect(sectorDisplayName(emergency, bn)).toBe('জরুরি তহবিল');
  expect(sectorDisplayName(sector('family', 'পরিবার'), en)).toBe('Family');
});

it('shows a renamed one, and a custom one, as it was typed', () => {
  expect(sectorDisplayName(sector('emergency', 'আপদকালীন'), en)).toBe('আপদকালীন');
  expect(sectorDisplayName(sector('custom', 'হজ'), en)).toBe('হজ');
  // The seeded name of another kind is a name someone chose.
  expect(sectorDisplayName(sector('custom', 'সদকা'), en)).toBe('সদকা');
  expect(hasSeededName(sector('custom', 'সদকা'))).toBe(false);
});
