export function normalizeItemKey(name: string): string {
  return name
    .replace(/[‌‍]/g, '')
    .normalize('NFC')
    .trim()
    .replace(/\s+/g, ' ')
    .toLocaleLowerCase('en');
}

/**
 * Whether something can have this name. Its verdict is found by the name in a URL, where "." and
 * ".." mean another address, even when encoded.
 */
export const isItemName = (name: string): boolean =>
  !['', '.', '..'].includes(normalizeItemKey(name));
