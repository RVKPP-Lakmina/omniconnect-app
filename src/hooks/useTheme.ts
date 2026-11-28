import { useCallback, useState } from 'react';

const THEME_STORAGE_KEY = 'omniconnect.theme';

/** Light / dark toggle persisted locally. The initial class is applied in `main.tsx` to avoid a flash. */
export function useTheme() {
  const [isDark, setIsDark] = useState(() => document.documentElement.classList.contains('dark'));

  const toggle = useCallback(() => {
    const next = !isDark;

    document.documentElement.classList.toggle('dark', next);
    localStorage.setItem(THEME_STORAGE_KEY, next ? 'dark' : 'light');
    setIsDark(next);
  }, [isDark]);

  return { isDark, toggle };
}

export function applySavedTheme() {
  if (localStorage.getItem(THEME_STORAGE_KEY) === 'dark') {
    document.documentElement.classList.add('dark');
  }
}
