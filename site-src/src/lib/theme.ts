// Theme: 'system' follows the device (prefers-color-scheme); 'light' and 'dark' are fixed choices.
export type ThemeMode = 'system' | 'light' | 'dark';
export type Theme = 'light' | 'dark';
export const THEME_KEY = 'agentry-theme';

export function getMode(): ThemeMode {
  if (typeof window === 'undefined') return 'system';
  try { const v = localStorage.getItem(THEME_KEY); if (v === 'light' || v === 'dark') return v; } catch {}
  return 'system';
}
export function resolve(mode: ThemeMode): Theme {
  if (mode !== 'system') return mode;
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
}
export function getTheme(): Theme { return resolve(getMode()); }
export function setMode(mode: ThemeMode): void {
  if (typeof window === 'undefined') return;
  try { if (mode === 'system') localStorage.removeItem(THEME_KEY); else localStorage.setItem(THEME_KEY, mode); } catch {}
  applyTheme(resolve(mode));
  document.documentElement.dataset.themeMode = mode;
}
/** system → light → dark → system */
export function cycleMode(): ThemeMode {
  const next: ThemeMode = { system: 'light', light: 'dark', dark: 'system' }[getMode()] as ThemeMode;
  setMode(next);
  return next;
}
export function setTheme(theme: Theme): void { setMode(theme); }
export function toggleTheme(): Theme { cycleMode(); return getTheme(); }
export function applyTheme(theme: Theme): void {
  if (typeof document === 'undefined') return;
  const html = document.documentElement;
  html.classList.remove('light', 'dark');
  html.classList.add(theme);
}
export function initTheme(): void { if (typeof window !== 'undefined') applyTheme(getTheme()); }
