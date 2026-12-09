'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const LINKS = [
  { href: '/', label: 'Dashboard', icon: '◎' },
  { href: '/providers', label: 'Providers', icon: '◉' },
  { href: '/jobs', label: 'Jobs', icon: '▤' },
] as const;

/** Sidebar links. `pathname` is null in the prerendered shell (no link highlighted yet). */
export function NavLinks({ pathname }: { pathname: string | null }) {
  return (
    <nav className="flex gap-1 md:flex-col" aria-label="Main">
      {LINKS.map((l) => {
        const active = pathname != null && (l.href === '/' ? pathname === '/' : pathname.startsWith(l.href));
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={active ? 'page' : undefined}
            className={`flex items-center gap-3 rounded-full px-4 py-2.5 text-sm font-semibold transition ${
              active ? 'bg-ink text-on-ink' : 'text-ink-muted hover:bg-surface hover:text-ink'
            }`}
          >
            <span aria-hidden className="w-4 text-center">
              {l.icon}
            </span>
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}

/** Reads the URL, so it must render inside <Suspense> (see the panel layout). */
export function Nav() {
  return <NavLinks pathname={usePathname()} />;
}
