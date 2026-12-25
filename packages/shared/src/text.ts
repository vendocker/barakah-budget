import { z } from 'zod';

/**
 * Text that people type. Control characters cannot be seen, and the database refuses one of them
 * (NUL) with an error; only tabs and line breaks are left alone.
 */
export const TextSchema = z
  .string()
  .regex(/^(?:\P{Cc}|[\t\n\r])*$/u, { error: 'Remove the characters that cannot be shown' });
