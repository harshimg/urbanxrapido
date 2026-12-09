'use client';

import { useEffect, useState } from 'react';

type Theme = 'light' | 'dark';

/** Light / dark switch. Light is the default; the choice is saved in localStorage (see THEME_SCRIPT in the root layout). */
export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>('light');

  useEffect(() => {
    setTheme(document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');
  }, []);

  function choose(next: Theme) {
    setTheme(next);
    if (next === 'dark') document.documentElement.dataset.theme = 'dark';
    else delete document.documentElement.dataset.theme;
    try {
      localStorage.setItem('uxr.theme', next);
    } catch {}
  }

  return (
    <div role="radiogroup" aria-label="Appearance" className="flex gap-1 rounded-xl bg-surface p-1">
      {(['light', 'dark'] as const).map((t) => (
        <button
          key={t}
          type="button"
          role="radio"
          aria-checked={theme === t}
          onClick={() => choose(t)}
          className={`flex-1 rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition ${
            theme === t ? 'bg-surface-raised text-ink shadow-sm' : 'text-ink-muted hover:text-ink'
          }`}
        >
          {t === 'light' ? '☀ Light' : '☾ Dark'}
        </button>
      ))}
    </div>
  );
}
