export type ThemeMode = 'day' | 'night';
export type ThemePreference = 'auto' | ThemeMode;

export const THEME_STORAGE_KEY = 'btw7n-theme-preference';

/**
 * Resolves the current 0..23 hour in the visitor's browser timezone
 * using Intl.DateTimeFormat().resolvedOptions().timeZone and Date.
 */
export function getLocalHour(date: Date = new Date(), explicitTimeZone?: string): number {
  const timeZone =
    explicitTimeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;

  try {
    if (timeZone) {
      const parts = new Intl.DateTimeFormat('en-GB', {
        timeZone,
        hour: '2-digit',
        hourCycle: 'h23',
      }).formatToParts(date);

      const hourValue = parts.find((part) => part.type === 'hour')?.value;
      if (hourValue !== undefined) {
        const parsed = Number(hourValue);
        if (!Number.isNaN(parsed) && parsed >= 0 && parsed <= 23) {
          return parsed === 24 ? 0 : parsed;
        }
      }
    }
  } catch {
    // Fallback cleanly to Date.prototype.getHours if Intl rejects an environment timezone
  }

  return date.getHours();
}

/**
 * Day Mode: 06:00 to 17:59
 * Night Mode: 18:00 to 05:59
 */
export function resolveTimeBasedTheme(
  date: Date = new Date(),
  explicitTimeZone?: string,
): ThemeMode {
  const hour = getLocalHour(date, explicitTimeZone);
  return hour >= 6 && hour < 18 ? 'day' : 'night';
}

export function readStoredThemePreference(): ThemePreference {
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (raw === 'day' || raw === 'night' || raw === 'auto') {
      return raw;
    }
  } catch {
    // Ignore storage access errors (e.g. strict privacy modes)
  }
  return 'auto';
}

export function writeStoredThemePreference(preference: ThemePreference): void {
  try {
    if (preference === 'auto') {
      window.localStorage.removeItem(THEME_STORAGE_KEY);
    } else {
      window.localStorage.setItem(THEME_STORAGE_KEY, preference);
    }
  } catch {
    // Ignore storage write errors
  }
}
