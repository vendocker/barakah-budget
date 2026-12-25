import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ImageResponse } from 'next/og';

export const alt = 'Barakah Budget: mindful, halal-conscious budgeting';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

// Generated at build time (no request-time APIs), from the same logo the app uses.
export default async function OpengraphImage() {
  const logo = await readFile(join(process.cwd(), 'public/brand/logo.png'));
  const logoSrc = `data:image/png;base64,${logo.toString('base64')}`;
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        padding: '80px 96px',
        background: 'linear-gradient(135deg, #090f0d 0%, #111b17 60%, #15221d 100%)',
        color: '#eee8da',
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- ImageResponse needs a plain img */}
      <img src={logoSrc} width={132} height={132} alt="" style={{ borderRadius: 28 }} />
      <div
        style={{ display: 'flex', fontSize: 76, fontWeight: 700, marginTop: 44, letterSpacing: -2 }}
      >
        Barakah Budget
      </div>
      <div style={{ display: 'flex', fontSize: 34, marginTop: 16, color: '#a9ae9f' }}>
        Know your money. Spend with barakah.
      </div>
      <div
        style={{
          display: 'flex',
          marginTop: 40,
          width: 120,
          height: 6,
          borderRadius: 3,
          background: '#d9ad5b',
        }}
      />
    </div>,
    size,
  );
}
