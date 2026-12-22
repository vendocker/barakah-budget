import { Fraunces, Instrument_Sans, Noto_Sans_Bengali } from 'next/font/google';

// Self-hosted at build time by next/font: no runtime requests to Google.
export const displayFont = Fraunces({
  subsets: ['latin'],
  axes: ['opsz', 'SOFT'],
  style: ['normal', 'italic'],
  variable: '--font-display',
  display: 'swap',
  fallback: ['Iowan Old Style', 'Palatino Linotype', 'Georgia', 'serif'],
});

export const uiFont = Instrument_Sans({
  subsets: ['latin'],
  variable: '--font-ui',
  display: 'swap',
  fallback: ['system-ui', 'Segoe UI', 'Roboto', 'sans-serif'],
});

// Bangla, chosen for its clear digits (১ is not mistaken for ৯ or ৬ in amounts). Not preloaded (most first visits are English); swaps in when Bangla text appears.
export const banglaFont = Noto_Sans_Bengali({
  subsets: ['bengali'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-bn',
  display: 'swap',
  preload: false,
  fallback: ['Vrinda', 'Nirmala UI', 'sans-serif'],
});
