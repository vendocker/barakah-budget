import { expect, test, vi } from 'vitest';
import SignInPage from './page';

vi.mock('@barakah/ui/i18n/server', () => ({ getI18n: vi.fn() }));
vi.mock('../../../lib/ledger-data', () => ({ getSignedInLedgers: async () => null }));
vi.mock('../../../components/auth/sign-in', () => ({ SignIn: () => null }));
vi.mock('../../../config/public-config', () => ({ getPublicConfig: () => ({}) }));

test.each([
  ['google', 'google'],
  ['google_email', 'google_email'],
  ['anything', undefined],
  [undefined, undefined],
])('?error=%s says why Google did not work: %s', async (error, shown) => {
  const page = await SignInPage({ searchParams: Promise.resolve({ error }) });
  expect(page.props.googleError).toBe(shown);
});
