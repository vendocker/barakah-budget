import { expect, test, vi } from 'vitest';

// next/font only runs inside the Next.js compiler; record which font is asked for instead.
const fonts = vi.hoisted(() => ({
  Fraunces: vi.fn(),
  Instrument_Sans: vi.fn(),
  Noto_Sans_Bengali: vi.fn(),
}));
vi.mock('next/font/google', () => fonts);

test('Bangla uses Noto Sans Bengali, not preloaded, so English pages never download it', async () => {
  await import('./fonts');
  expect(fonts.Noto_Sans_Bengali).toHaveBeenCalledWith(
    expect.objectContaining({ subsets: ['bengali'], variable: '--font-bn', preload: false }),
  );
});
