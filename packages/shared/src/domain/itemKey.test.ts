import { describe, expect, it } from 'vitest';
import { isItemName, normalizeItemKey } from './itemKey.js';

describe('normalizeItemKey', () => {
  it('trims whitespace', () => {
    expect(normalizeItemKey(' চাল ')).toBe('চাল');
    expect(normalizeItemKey('চাল')).toBe('চাল');
    expect(normalizeItemKey('চাল  ')).toBe('চাল');
  });
  it('lowercases Latin', () => {
    expect(normalizeItemKey('Rice')).toBe(normalizeItemKey('rice'));
  });
  it('collapses inner whitespace', () => {
    expect(normalizeItemKey('red   lentil')).toBe('red lentil');
  });
  it('does not transliterate', () => {
    expect(normalizeItemKey('চাল')).not.toBe(normalizeItemKey('chal'));
  });
  it('ignores invisible joiners (ZWJ and ZWNJ)', () => {
    expect(normalizeItemKey('চা\u200Cল')).toBe(normalizeItemKey('চাল'));
    expect(normalizeItemKey('চা\u200Dল')).toBe('চাল');
  });
});

describe('isItemName', () => {
  it('needs something to remember a verdict by', () => {
    for (const name of ['', '  ', '\u200d', '.', ' .. ']) expect(isItemName(name)).toBe(false);
    for (const name of ['চাল', '7', '🍕', '...', 'No. 7']) expect(isItemName(name)).toBe(true);
  });
});
