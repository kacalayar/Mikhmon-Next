"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { STORAGE_KEYS } from "@/lib/constants";
import {
  THEME_PRESETS,
  translate,
  type Language,
  type ThemePreset,
} from "@/lib/i18n";

interface PreferencesContextValue {
  language: Language;
  setLanguage: (lang: Language) => void;
  preset: ThemePreset;
  setPreset: (preset: ThemePreset) => void;
  t: (key: string) => string;
}

const PreferencesContext = createContext<PreferencesContextValue>({
  language: "en",
  setLanguage: () => {},
  preset: "default",
  setPreset: () => {},
  t: (k) => k,
});

const PRESET_KEY = "mikhmon_theme_preset";

export function PreferencesProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [language, setLanguageState] = useState<Language>(() => {
    if (typeof window === "undefined") return "en";
    const saved = localStorage.getItem(STORAGE_KEYS.LANGUAGE);
    return saved === "id" ? "id" : "en";
  });

  const [preset, setPresetState] = useState<ThemePreset>(() => {
    if (typeof window === "undefined") return "default";
    const saved = localStorage.getItem(PRESET_KEY) as ThemePreset | null;
    return saved && saved in THEME_PRESETS ? saved : "default";
  });

  useEffect(() => {
    const root = document.documentElement;
    const cfg = THEME_PRESETS[preset];
    if (cfg?.primary) {
      root.style.setProperty("--primary", cfg.primary);
      root.style.setProperty("--primary-foreground", cfg.primaryForeground || "#fff");
      root.style.setProperty("--ring", cfg.primary);
    } else {
      root.style.removeProperty("--primary");
      root.style.removeProperty("--primary-foreground");
      root.style.removeProperty("--ring");
    }
  }, [preset]);

  function setLanguage(lang: Language) {
    setLanguageState(lang);
    localStorage.setItem(STORAGE_KEYS.LANGUAGE, lang);
  }

  function setPreset(next: ThemePreset) {
    setPresetState(next);
    localStorage.setItem(PRESET_KEY, next);
  }

  return (
    <PreferencesContext.Provider
      value={{
        language,
        setLanguage,
        preset,
        setPreset,
        t: (key: string) => translate(language, key),
      }}
    >
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferences() {
  return useContext(PreferencesContext);
}
