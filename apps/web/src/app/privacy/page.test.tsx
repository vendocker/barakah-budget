// @vitest-environment jsdom
import { bn } from '@barakah/ui/i18n/dictionaries';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import PrivacyPage from './page';

vi.mock('@barakah/ui/i18n/server', () => ({
  getI18n: async () => ({ t: bn, locale: 'bn' }),
}));

beforeEach(() => {
  vi.stubEnv('APP_ENV', 'test');
  vi.stubEnv('API_INTERNAL_URL', 'http://api:4000/api');
  vi.stubEnv('API_PUBLIC_URL', 'https://b.example/api');
});
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

it('promises sources only while the app shows them', async () => {
  vi.stubEnv('RELIGIOUS_CONTENT_ENABLED', '');
  render(await PrivacyPage());
  expect(screen.queryByText(bn.privacy.ruling)).toBeNull();
  expect(screen.getByText(bn.privacy.rulingWithoutSources)).toBeTruthy();
  cleanup();

  vi.stubEnv('RELIGIOUS_CONTENT_ENABLED', 'true');
  render(await PrivacyPage());
  expect(screen.getByText(bn.privacy.ruling)).toBeTruthy();
});
