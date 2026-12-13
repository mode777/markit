import {
  useLayoutEffect,
  useState,
  type ReactNode,
} from "react";
import {
  clampTextSize,
  normalizeLineHeight,
  readPreferences,
  writePreferences,
  type ReadingPreferences,
} from "../../lib/storage/preferences";
import {
  PreferencesContext,
  type PreferencesContextValue,
} from "./preferencesContext";

export function PreferencesProvider({
  children,
  initialPreferences,
}: {
  children: ReactNode;
  initialPreferences?: ReadingPreferences;
}) {
  const [preferences, setPreferences] = useState<ReadingPreferences>(() =>
    initialPreferences === undefined ? readPreferences() : initialPreferences,
  );

  useLayoutEffect(() => {
    const root = document.documentElement;
    root.style.setProperty("--reading-size", `${preferences.textSize / 16}rem`);
    root.style.setProperty("--reading-leading", String(preferences.lineHeight));
  }, [preferences]);

  const update = (next: ReadingPreferences) => {
    setPreferences(next);
    writePreferences(next);
  };

  const value: PreferencesContextValue = {
    preferences,
    setTextSize: (textSize) =>
      update({ ...preferences, textSize: clampTextSize(textSize) }),
    setLineHeight: (lineHeight) =>
      update({ ...preferences, lineHeight: normalizeLineHeight(lineHeight) }),
  };

  return (
    <PreferencesContext.Provider value={value}>
      {children}
    </PreferencesContext.Provider>
  );
}
