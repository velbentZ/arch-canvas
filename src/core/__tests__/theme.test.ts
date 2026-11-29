import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  THEME_STORAGE_KEY,
  applyThemeMeta,
  getThemePreference,
  resolveTheme,
  setThemePreference,
  toggleThemePreference,
} from '../theme';

describe('core/theme', () => {
  beforeEach(() => {
    localStorage.clear();
    document.head.innerHTML = '<meta name="color-scheme" content="light dark">';
    vi.mocked(window.matchMedia).mockImplementation((query: string) => ({
      matches: false, // OS prefers light
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));
  });

  it('defaults to system preference and maps meta to light dark', () => {
    expect(getThemePreference()).toBe('system');
    applyThemeMeta('system');
    const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
    expect(meta?.content).toBe('light dark');
    expect(resolveTheme('system')).toBe('light');
  });

  it('stores explicit dark/light overrides and clears storage on system revert', () => {
    setThemePreference('dark');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
    expect(document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]')?.content).toBe('dark');

    setThemePreference('system');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBeNull();
    expect(document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]')?.content).toBe('light dark');
  });

  it('two-state toggle pins opposite of OS and reverts to system when toggled back', () => {
    // OS is light, currently system -> toggle pins dark
    expect(toggleThemePreference()).toBe('dark');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');

    // Toggle again -> target is light which matches OS -> removes override (system)
    expect(toggleThemePreference()).toBe('system');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBeNull();
  });
});
