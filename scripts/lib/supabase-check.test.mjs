import { expect, test } from 'vitest';
import { redact } from './supabase-check.mjs';

test('redact hides an address and its password, however it is written', () => {
  const url = 'postgresql://reader:p%40ss-word@db.example.com:5432/postgres';
  const text = `cannot reach ${url} with p@ss-word or p%40ss-word`;
  expect(redact(text, [url])).toBe('cannot reach *** with *** or ***');
});

test('redact leaves the text alone when there is nothing to hide', () => {
  expect(redact('no users', [undefined, 'postgresql://localhost/x', 'not an address'])).toBe(
    'no users',
  );
});

test('redact copes with a percent sign that is not escaped', () => {
  const url = 'postgresql://reader:50%zz@db.example.com/postgres';
  expect(redact('refused 50%zz', [url])).toBe('refused ***');
});
