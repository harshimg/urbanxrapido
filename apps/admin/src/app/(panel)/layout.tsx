import { Suspense } from 'react';
import { Nav, NavLinks } from '@/components/nav';
import { ThemeToggle } from '@/components/theme-toggle';
import { logout } from './actions';

export default function PanelLayout({ children }: LayoutProps<'/'>) {
  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <aside className="flex shrink-0 flex-col gap-6 border-b border-line px-4 py-4 md:sticky md:top-0 md:h-screen md:w-60 md:border-b-0 md:border-r md:py-6">
        <div className="flex items-center justify-between md:block">
          <div className="flex items-center gap-2 px-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-ink text-on-ink" aria-hidden>
              ⚡
            </span>
            <span className="font-bold">UrbanXRapid</span>
            <span className="rounded-full border border-line px-2 py-0.5 text-[10px] font-semibold uppercase text-ink-muted">Admin</span>
          </div>
          <form action={logout} className="md:hidden">
            <button className="text-sm font-semibold text-ink-muted hover:text-ink">Sign out</button>
          </form>
        </div>
        <Suspense fallback={<NavLinks pathname={null} />}>
          <Nav />
        </Suspense>
        <div className="md:mt-auto">
          <ThemeToggle />
        </div>
        <form action={logout} className="hidden md:block">
          <button className="w-full rounded-full border border-line px-4 py-2.5 text-sm font-semibold text-ink-muted hover:text-ink">
            Sign out
          </button>
        </form>
      </aside>
      <main className="min-w-0 flex-1 px-4 py-6 md:px-8 md:py-8">
        <div className="mx-auto max-w-[1280px]">{children}</div>
      </main>
    </div>
  );
}
