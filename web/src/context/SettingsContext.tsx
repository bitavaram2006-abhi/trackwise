import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { SettingsContext } from './useSettings';

const STORAGE_KEY = 'trackwise.settings.v1';

interface StoredSettings {
  darkMode: boolean;
  requireLogin: boolean;
  allowGoogleSignIn: boolean;
}

const DEFAULT_SETTINGS: StoredSettings = {
  darkMode: false,
  requireLogin: true,
  allowGoogleSignIn: true,
};

function readInitialSettings(): StoredSettings {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<StoredSettings>;
    return {
      darkMode:
        typeof parsed.darkMode === 'boolean'
          ? parsed.darkMode
          : DEFAULT_SETTINGS.darkMode,
      requireLogin:
        typeof parsed.requireLogin === 'boolean'
          ? parsed.requireLogin
          : DEFAULT_SETTINGS.requireLogin,
      allowGoogleSignIn:
        typeof parsed.allowGoogleSignIn === 'boolean'
          ? parsed.allowGoogleSignIn
          : DEFAULT_SETTINGS.allowGoogleSignIn,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<StoredSettings>(readInitialSettings);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', settings.darkMode);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage quota / privacy mode errors
    }
  }, [settings]);

  const setDarkMode = (darkMode: boolean) =>
    setSettings((prev) => ({ ...prev, darkMode }));

  const toggleDarkMode = () =>
    setSettings((prev) => ({ ...prev, darkMode: !prev.darkMode }));

  const setRequireLogin = (requireLogin: boolean) =>
    setSettings((prev) => ({ ...prev, requireLogin }));

  const setAllowGoogleSignIn = (allowGoogleSignIn: boolean) =>
    setSettings((prev) => ({ ...prev, allowGoogleSignIn }));

  return (
    <SettingsContext.Provider
      value={{
        darkMode: settings.darkMode,
        setDarkMode,
        toggleDarkMode,
        requireLogin: settings.requireLogin,
        setRequireLogin,
        allowGoogleSignIn: settings.allowGoogleSignIn,
        setAllowGoogleSignIn,
      }}
    >
      {children}
    </SettingsContext.Provider>
  );
}
