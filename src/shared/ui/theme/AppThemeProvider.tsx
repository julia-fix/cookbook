"use client";

import { MantineProvider } from "@mantine/core";
import type { ReactNode } from "react";
import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { appTheme } from "./theme";

const THEME_STORAGE_KEY = "cookbook-theme";

export type ThemeMode = "light" | "dark";

type AppThemeContextValue = {
  mode: ThemeMode;
  setMode: (mode: ThemeMode) => void;
  toggleMode: () => void;
};

const AppThemeContext = createContext<AppThemeContextValue | null>(null);

type AppThemeProviderProps = {
  children: ReactNode;
};

export function AppThemeProvider({ children }: AppThemeProviderProps) {
  const [mode, setMode] = useState<ThemeMode>("light");

  useEffect(() => {
    const storage =
      typeof window !== "undefined" &&
      window.localStorage &&
      typeof window.localStorage.getItem === "function"
        ? window.localStorage
        : null;
    const savedMode = storage?.getItem(THEME_STORAGE_KEY);
    if (savedMode === "light" || savedMode === "dark") {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setMode(savedMode);
    }
  }, []);

  useEffect(() => {
    if (
      typeof window !== "undefined" &&
      window.localStorage &&
      typeof window.localStorage.setItem === "function"
    ) {
      window.localStorage.setItem(THEME_STORAGE_KEY, mode);
    }
  }, [mode]);

  const value = useMemo<AppThemeContextValue>(
    () => ({
      mode,
      setMode,
      toggleMode: () => {
        setMode((current) => (current === "light" ? "dark" : "light"));
      },
    }),
    [mode],
  );

  return (
    <AppThemeContext.Provider value={value}>
      <MantineProvider theme={appTheme} defaultColorScheme="light" forceColorScheme={mode}>
        {children}
      </MantineProvider>
    </AppThemeContext.Provider>
  );
}

export function useAppTheme(): AppThemeContextValue {
  const context = useContext(AppThemeContext);
  if (!context) {
    throw new Error("useAppTheme must be used within AppThemeProvider");
  }
  return context;
}
