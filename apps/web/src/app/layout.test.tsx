import { Children, isValidElement, type ReactElement, type ReactNode } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { ReligiousContentProvider } from '../components/religious-content';
import RootLayout from './layout';

vi.mock('next/headers', () => ({
  cookies: async () => ({ get: () => undefined, has: () => false }),
}));
vi.mock('@barakah/ui/i18n/server', () => ({
  getI18n: async () => ({ locale: 'bn' }),
  hasLocaleChoice: async () => true,
}));
vi.mock('@barakah/ui/fonts', () => ({ banglaFont: {}, displayFont: {}, uiFont: {} }));

/** The first element of this type in what the layout returns. */
function find(node: ReactNode, type: unknown): ReactElement<{ enabled: boolean }> | undefined {
  for (const child of Children.toArray(node)) {
    if (!isValidElement<{ enabled: boolean; children?: ReactNode }>(child)) continue;
    const found = child.type === type ? child : find(child.props.children, type);
    if (found) return found;
  }
  return undefined;
}

afterEach(() => vi.unstubAllEnvs());

it.each([
  ['', false],
  ['true', true],
])('RELIGIOUS_CONTENT_ENABLED=%s tells every page: %s', async (value, enabled) => {
  vi.stubEnv('APP_ENV', 'test');
  vi.stubEnv('API_INTERNAL_URL', 'http://api:4000/api');
  vi.stubEnv('API_PUBLIC_URL', 'https://b.example/api');
  vi.stubEnv('RELIGIOUS_CONTENT_ENABLED', value);
  const page = await RootLayout({ children: null });
  expect(find(page, ReligiousContentProvider)?.props.enabled).toBe(enabled);
});
