import Image from 'next/image';
import Link from 'next/link';

/** The Barakah Budget mark. Swap `public/brand/logo.png` to change it everywhere. */
export function BrandLogo({
  size = 36,
  alt = 'Barakah Budget logo',
  decorative = false,
  priority = false,
  unoptimized = false,
}: {
  size?: number;
  alt?: string;
  /** True when a visible wordmark sits next to it (avoids reading the name twice). */
  decorative?: boolean;
  priority?: boolean;
  unoptimized?: boolean;
}) {
  return (
    <Image
      src="/brand/logo.png"
      width={size}
      height={size}
      alt={decorative ? '' : alt}
      className="brand-logo"
      priority={priority}
      unoptimized={unoptimized}
    />
  );
}

/** Logo + wordmark, linking home (or to `href`). */
export function Brand({
  href = '/',
  label = 'Barakah Budget home',
}: {
  href?: string;
  label?: string;
}) {
  return (
    <Link href={href} className="brand" aria-label={label}>
      <BrandLogo size={36} decorative priority />
      <span className="brand-name">Barakah Budget</span>
    </Link>
  );
}
