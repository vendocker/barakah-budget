import { connection } from 'next/server';
import { getPublicConfig, serializePublicConfig } from './public-config';

/** Exposes runtime public config as window.__BARAKAH_CONFIG__ for non-React browser code. */
export async function RuntimeConfigScript() {
  await connection(); // render per request, never bake env into the build
  const json = serializePublicConfig(getPublicConfig());
  return <script dangerouslySetInnerHTML={{ __html: `window.__BARAKAH_CONFIG__=${json};` }} />;
}
