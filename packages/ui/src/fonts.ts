import { Fraunces, Noto_Sans_Bengali, Instrument_Sans } from 'next/font/google';

// Self-hosted at build time by next/font: no runtime requests to Google.
export const displayFont = Fraunces({
  subsets: ['latin'],
  axes: ['opsz', 'SOFT'],
  style: ['normal', 'italic'],
  variable: '--font-display',
  display: 'swap',
  fallback: ['Iowan Old Style', 'Palatino Linotype', 'Georgia', 'serif'],
});

// No fallback list: system fonts here would come before Bangla in `--font-sans` (tokens.css) and
// draw ৳ in their own style. That stack ends with them instead.
export const uiFont = Instrument_Sans({
  subsets: ['latin'],
  variable: '--font-ui',
  display: 'swap',
});

// Bangla. Not preloaded (most first visits are English); swaps in when Bangla text appears.
export const banglaFont = Noto_Sans_Bengali({
  subsets: ['bengali'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-bn',
  display: 'swap',
  preload: false,
  fallback: ['Vrinda', 'Nirmala UI', 'sans-serif'],
});
