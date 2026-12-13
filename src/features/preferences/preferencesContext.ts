import { createContext } from "react";
import type { ReadingPreferences } from "../../lib/storage/preferences";

export type PreferencesContextValue = {
  preferences: ReadingPreferences;
  setTextSize: (value: number) => void;
  setLineHeight: (value: number) => void;
};

export const PreferencesContext =
  createContext<PreferencesContextValue | null>(null);
