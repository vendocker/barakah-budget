import type { AppEnv } from '@barakah/shared';
import { loadWebEnv } from './env';

/** Values the browser needs. Never put secrets here. */
export type PublicConfig = {
  apiUrl: string;
  appEnv: AppEnv;
  authMode: 'email' | 'phone';
  googleEnabled: boolean;
};

/** Server only: build the browser config from runtime env vars. */
export function getPublicConfig(): PublicConfig {
  const env = loadWebEnv();
  return {
    apiUrl: env.API_PUBLIC_URL,
    appEnv: env.APP_ENV,
    authMode: env.AUTH_MODE,
    googleEnabled: env.GOOGLE_CLIENT_ID !== undefined,
  };
}

const UNSAFE: Record<string, string> = {
  '<': '\\u003c',
  '>': '\\u003e',
  '&': '\\u0026',
  '\u2028': '\\u2028',
  '\u2029': '\\u2029',
};

/** JSON that is safe to embed inside an inline <script> tag. */
export function serializePublicConfig(config: PublicConfig): string {
  return JSON.stringify(config).replace(/[<>&\u2028\u2029]/g, (ch) => UNSAFE[ch] ?? ch);
}
