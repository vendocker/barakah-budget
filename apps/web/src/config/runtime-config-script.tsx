import { connection } from 'next/server';
import { ConfigScript } from './config-script';
import { getPublicConfig, serializePublicConfig } from './public-config';

/** Exposes runtime public config as window.__BARAKAH_CONFIG__ for browser code. */
export async function RuntimeConfigScript() {
  await connection(); // render per request, never bake env into the build
  return <ConfigScript json={serializePublicConfig(getPublicConfig())} />;
}
