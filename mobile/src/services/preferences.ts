/**
 * Display preferences: theme (night / day), contrast and language. Saved on
 * the phone; applied to `colors`, `type` and `t()` before the screens render.
 */
import * as SecureStore from 'expo-secure-store';

import { applyTheme, type Contrast, type ThemeMode } from '../theme';
import { deviceLanguage, isLanguage, setLanguage, type Language } from '../i18n';

export interface Preferences {
  theme: ThemeMode;
  contrast: Contrast;
  language: Language;
}

const STORAGE_KEY = 'display_preferences';

export function defaultPreferences(): Preferences {
  return { theme: 'dark', contrast: 'normal', language: deviceLanguage() };
}

/** Saved values that are still valid, the defaults for the rest. */
export function parsePreferences(raw: string | null): Preferences {
  const defaults = defaultPreferences();
  let saved: Partial<Record<keyof Preferences, unknown>> = {};
  try {
    saved = raw ? JSON.parse(raw) : {};
  } catch {
    saved = {};
  }
  return {
    theme: saved.theme === 'light' || saved.theme === 'dark' ? saved.theme : defaults.theme,
    contrast: saved.contrast === 'high' || saved.contrast === 'normal' ? saved.contrast : defaults.contrast,
    language: isLanguage(saved.language) ? saved.language : defaults.language,
  };
}

export function applyPreferences(p: Preferences): void {
  applyTheme(p.theme, p.contrast);
  setLanguage(p.language);
}

export async function loadPreferences(): Promise<Preferences> {
  let raw: string | null = null;
  try {
    raw = await SecureStore.getItemAsync(STORAGE_KEY);
  } catch (e) {
    console.warn('[preferences] load', e);
  }
  return parsePreferences(raw);
}

export async function savePreferences(p: Preferences): Promise<void> {
  await SecureStore.setItemAsync(STORAGE_KEY, JSON.stringify(p));
}
