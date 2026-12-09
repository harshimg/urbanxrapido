'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

/** Re-renders the server data every `seconds` while the tab is visible. */
export function AutoRefresh({ seconds = 10 }: { seconds?: number }) {
  const router = useRouter();
  const [last, setLast] = useState<Date | null>(null);
  useEffect(() => {
    const t = setInterval(() => {
      if (document.visibilityState === 'visible') {
        router.refresh();
        setLast(new Date());
      }
    }, seconds * 1000);
    return () => clearInterval(t);
  }, [router, seconds]);
  return (
    <span className="inline-flex items-center gap-2 text-xs text-ink-muted" aria-live="off">
      <span className="h-2 w-2 animate-pulse rounded-full bg-success" aria-hidden />
      Live · refreshes every {seconds}s{last ? ` · ${last.toLocaleTimeString('en-IN')}` : ''}
    </span>
  );
}
