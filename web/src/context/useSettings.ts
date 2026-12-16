import { createContext, useContext } from 'react';

export interface SettingsContextValue {
  darkMode: boolean;
  setDarkMode: (enabled: boolean) => void;
  toggleDarkMode: () => void;
  requireLogin: boolean;
  setRequireLogin: (required: boolean) => void;
  allowGoogleSignIn: boolean;
  setAllowGoogleSignIn: (allowed: boolean) => void;
}

export const SettingsContext = createContext<SettingsContextValue | null>(null);

export function useSettings(): SettingsContextValue {
  const context = useContext(SettingsContext);
  if (!context) {
    throw new Error('useSettings must be used within a SettingsProvider');
  }
  return context;
}
