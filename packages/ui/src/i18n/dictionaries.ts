import { bn } from './bn';
import type { Locale } from './config';
import { type Dictionary, en } from './en';

export const dictionaries: Record<Locale, Dictionary> = { en, bn };
export { bn, en };
export type { Dictionary };
