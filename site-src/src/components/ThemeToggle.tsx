import { useState, useEffect } from 'react';
import { cycleMode, getMode, type ThemeMode } from '../lib/theme';

const LABEL: Record<ThemeMode, [string, string]> = {
  system: ['Theme: follows your device', 'المظهر: حسب جهازك'],
  light: ['Theme: light', 'المظهر: فاتح'],
  dark: ['Theme: dark', 'المظهر: داكن'],
};

/** Three-way theme switch: system → light → dark. */
export default function ThemeToggle() {
  const [mode, setMode] = useState<ThemeMode>('system');
  const [ar, setAr] = useState(true);
  useEffect(() => {
    setMode(getMode());
    try { setAr(localStorage.getItem('ctm-lang') !== 'en'); } catch {}
  }, []);
  const label = LABEL[mode][ar ? 1 : 0];
  return (
    <button type="button" onClick={() => setMode(cycleMode())} aria-label={label} title={label}
      className="relative p-2 rounded-lg transition-colors hover:bg-[var(--color-surface-2)] flex items-center justify-center" data-theme-toggle>
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ color: 'var(--color-text-primary)' }}>
        {mode === 'light' && <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>}
        {mode === 'dark' && <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />}
        {mode === 'system' && <><rect x="3" y="4" width="18" height="12" rx="2" /><path d="M8 20h8M12 16v4" /><path d="M12 7a3 3 0 0 0 0 6z" fill="currentColor" /></>}
      </svg>
    </button>
  );
}
