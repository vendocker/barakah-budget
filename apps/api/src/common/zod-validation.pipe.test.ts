import { BadRequestException } from '@nestjs/common';
import { expect, test } from 'vitest';
import { z } from 'zod';
import { ZodValidationPipe } from './zod-validation.pipe.js';

const pipe = new ZodValidationPipe(z.object({ email: z.email(), password: z.string().min(8) }));

test('returns the parsed value', () => {
  expect(pipe.transform({ email: 'a@b.co', password: '12345678', extra: 1 })).toEqual({
    email: 'a@b.co',
    password: '12345678',
  });
});

test('throws 400 with field errors and never echoes input values', () => {
  try {
    pipe.transform({ email: 'nope', password: 'secret1' });
    expect.unreachable();
  } catch (e) {
    expect(e).toBeInstanceOf(BadRequestException);
    const body = (e as BadRequestException).getResponse() as Record<string, unknown>;
    expect(body.message).toBe('Validation failed');
    expect(Object.keys(body.errors as object).sort()).toEqual(['email', 'password']);
    expect(JSON.stringify(body)).not.toContain('secret1');
  }
});

test('a missing body is a 400, not a crash', () => {
  expect(() => pipe.transform(undefined)).toThrow(BadRequestException);
});
