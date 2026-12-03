import { useCallback, useEffect, useState } from 'react';
import {
  readStoredThemePreference,
  resolveTimeBasedTheme,
  THEME_STORAGE_KEY,
  type ThemeMode,
  type ThemePreference,
  writeStoredThemePreference,
} from '../utils/themeTime';

export interface ThemeState {
  activeTheme: ThemeMode;
  preference: ThemePreference;
  isManual: boolean;
  toggleTheme: () => void;
  setPreference: (pref: ThemePreference) => void;
  resetToAuto: () => void;
}

function applyDocumentTheme(theme: ThemeMode): void {
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.style.colorScheme = theme === 'night' ? 'dark' : 'light';
}

export function useThemeMode(): ThemeState {
  const [preference, setPreferenceState] = useState<ThemePreference>(() =>
    typeof window === 'undefined' ? 'auto' : readStoredThemePreference(),
  );

  const [autoTheme, setAutoTheme] = useState<ThemeMode>(() =>
    typeof window === 'undefined' ? 'day' : resolveTimeBasedTheme(),
  );

  const activeTheme: ThemeMode = preference === 'auto' ? autoTheme : preference;

  // Apply theme to <html> immediately on change
  useEffect(() => {
    applyDocumentTheme(activeTheme);
  }, [activeTheme]);

  // Enable smooth background/ink transitions only after first paint to prevent load flash
  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      document.documentElement.dataset.themeReady = 'true';
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  // Re-evaluate time & browser timezone periodically, on tab focus, and on visibility change
  useEffect(() => {
    const syncTimeTheme = () => {
      setAutoTheme(resolveTimeBasedTheme());
    };

    syncTimeTheme();

    const intervalId = window.setInterval(syncTimeTheme, 30_000);
    window.addEventListener('focus', syncTimeTheme);
    document.addEventListener('visibilitychange', syncTimeTheme);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', syncTimeTheme);
      document.removeEventListener('visibilitychange', syncTimeTheme);
    };
  }, []);

  // Keep preference synchronized across open tabs
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === THEME_STORAGE_KEY) {
        setPreferenceState(readStoredThemePreference());
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const setPreference = useCallback((nextPref: ThemePreference) => {
    writeStoredThemePreference(nextPref);
    setPreferenceState(nextPref);
    if (nextPref === 'auto') {
      setAutoTheme(resolveTimeBasedTheme());
    }
  }, []);

  const toggleTheme = useCallback(() => {
    const nextMode: ThemeMode = activeTheme === 'day' ? 'night' : 'day';
    setPreference(nextMode);
  }, [activeTheme, setPreference]);

  const resetToAuto = useCallback(() => {
    setPreference('auto');
  }, [setPreference]);

  return {
    activeTheme,
    preference,
    isManual: preference !== 'auto',
    toggleTheme,
    setPreference,
    resetToAuto,
  };
}
