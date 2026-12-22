'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useI18n } from '@barakah/ui/i18n/client';

const LINKS = [
  ['/dashboard', 'overview'],
  ['/transactions', 'transactions'],
  ['/accounts', 'accounts'],
  ['/categories', 'categories'],
] as const;

export function AppNav() {
  const pathname = usePathname();
  const { t } = useI18n();
  return (
    <nav className="nav" aria-label={t.nav.main}>
      {LINKS.map(([href, key]) => (
        <Link key={href} href={href} aria-current={pathname.startsWith(href) ? 'page' : undefined}>
          {t.nav[key]}
        </Link>
      ))}
    </nav>
  );
}
