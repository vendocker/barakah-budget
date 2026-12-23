// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ConfigScript } from './config-script';
import { type PublicConfig, serializePublicConfig } from './public-config';

const config: PublicConfig = {
  apiUrl: 'https://b.example/api?a=1&b=<2>',
  appEnv: 'test',
  authMode: 'email',
  googleEnabled: false,
};
const json = serializePublicConfig(config);

beforeEach(() => {
  delete window.__BARAKAH_CONFIG__;
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('is a script that runs in the page the server sends', () => {
  vi.stubGlobal('window', undefined);
  const html = renderToString(<ConfigScript json={json} />);
  vi.unstubAllGlobals();
  expect(html).toBe(`<script type="text/javascript">window.__BARAKAH_CONFIG__=${json};</script>`);
});

// After an error on the server React renders the whole page in the browser, where scripts it adds
// never run.
it('sets the config, without a warning, when React renders the page in the browser', () => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});
  render(<ConfigScript json={json} />);
  expect(window.__BARAKAH_CONFIG__).toEqual(config);
  expect(error).not.toHaveBeenCalled();
});
