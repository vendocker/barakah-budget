import { type Sector, SEEDED_SECTOR_NAMES } from '@barakah/shared';
import type { Dictionary } from '@barakah/ui/i18n/dictionaries';

type Named = Pick<Sector, 'name' | 'kind'>;

const seededKind = ({ name, kind }: Named) =>
  kind !== 'custom' && SEEDED_SECTOR_NAMES[kind] === name ? kind : null;

/** Whether nobody has renamed it. */
export const hasSeededName = (sector: Named): boolean => seededKind(sector) !== null;

/** Its name in the reader's language, until someone renames it: then as they typed it. */
export function sectorDisplayName(sector: Named, t: Dictionary): string {
  const kind = seededKind(sector);
  return kind ? t.savings.kind[kind] : sector.name;
}
