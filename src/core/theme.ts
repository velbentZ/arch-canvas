import type { ResolvedTheme, ThemePreference } from './types';

export const THEME_STORAGE_KEY = 'color-scheme';

function getSystemTheme(): ResolvedTheme {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return 'light';
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function getThemePreference(): ThemePreference {
  try {
    const stored = typeof window !== 'undefined' ? window.localStorage.getItem(THEME_STORAGE_KEY) : null;
    if (stored === 'light' || stored === 'dark') {
      return stored;
    }
  } catch {
    // Ignore storage access errors in private/restricted browsing contexts.
  }
  return 'system';
}

export function resolveTheme(preference: ThemePreference = getThemePreference()): ResolvedTheme {
  if (preference === 'light' || preference === 'dark') {
    return preference;
  }
  return getSystemTheme();
}

export function applyThemeMeta(preference: ThemePreference): void {
  if (typeof document === 'undefined') {
    return;
  }
  let meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
  if (!meta) {
    meta = document.createElement('meta');
    meta.name = 'color-scheme';
    document.head.appendChild(meta);
  }
  meta.content = preference === 'system' ? 'light dark' : preference;
}

export function setThemePreference(preference: ThemePreference): ThemePreference {
  try {
    if (typeof window !== 'undefined') {
      if (preference === 'system') {
        window.localStorage.removeItem(THEME_STORAGE_KEY);
      } else {
        window.localStorage.setItem(THEME_STORAGE_KEY, preference);
      }
    }
  } catch {
    // Still apply theme to meta even if persistence is blocked.
  }
  applyThemeMeta(preference);
  return preference;
}

/**
 * Two-state header toggle following modern-web-guidance `dark-mode-toggle`:
 * - Target is the opposite of the currently rendered theme.
 * - If target matches system preference, remove stored override so site follows OS again.
 * - Otherwise persist target literally.
 */
export function toggleThemePreference(): ThemePreference {
  const currentResolved = resolveTheme(getThemePreference());
  const target: ResolvedTheme = currentResolved === 'dark' ? 'light' : 'dark';
  const systemTheme = getSystemTheme();
  const next: ThemePreference = target === systemTheme ? 'system' : target;
  return setThemePreference(next);
}

export function subscribeThemeChanges(
  onChange: (preference: ThemePreference, resolved: ResolvedTheme) => void
): () => void {
  if (typeof window === 'undefined') {
    return () => {};
  }

  const notify = () => {
    const pref = getThemePreference();
    applyThemeMeta(pref);
    onChange(pref, resolveTheme(pref));
  };

  const handleStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === THEME_STORAGE_KEY) {
      notify();
    }
  };

  const mediaQuery =
    typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-color-scheme: dark)')
      : null;

  const handleMedia = () => {
    // Never remove stored override when OS switches; only re-resolve display state.
    const pref = getThemePreference();
    onChange(pref, resolveTheme(pref));
  };

  window.addEventListener('storage', handleStorage);
  mediaQuery?.addEventListener('change', handleMedia);

  return () => {
    window.removeEventListener('storage', handleStorage);
    mediaQuery?.removeEventListener('change', handleMedia);
  };
}
