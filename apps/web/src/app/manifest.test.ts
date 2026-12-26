import { expect, it } from 'vitest';
import manifest from './manifest';

it('declares an installable app with the dark theme and a maskable icon', () => {
  const appManifest = manifest();

  expect(appManifest.display).toBe('standalone');
  expect(appManifest.theme_color).toBe('#090f0d');
  expect(appManifest.start_url).toBe('/');
  expect(appManifest.icons).toContainEqual(
    expect.objectContaining({ src: '/icons/icon-maskable-512.png', purpose: 'maskable' }),
  );
});
