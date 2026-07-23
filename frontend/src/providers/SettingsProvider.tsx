"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { SettingsContext } from "@/contexts/SettingsContext";
import type { Settings, ThemeMode } from "@/types";
import { useTheme } from "next-themes";

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const { setTheme, theme } = useTheme();

  const [settings, setSettings] = useState<Settings>({
    theme: "system",
  });

  const updateTheme = useCallback(
    (theme: ThemeMode) => {
      setSettings((prev) => ({ ...prev, theme }));
      setTheme(theme);
    },
    [setTheme]
  );

  useEffect(() => {
    if (theme === "system") {
      document.documentElement.setAttribute("data-system", "true");
    } else {
      document.documentElement.removeAttribute("data-system");
    }
  }, [theme]);

  return (
    <SettingsContext.Provider
      value={{ settings, updateTheme, isOpen, setIsOpen }}
    >
      {children}
    </SettingsContext.Provider>
  );
}
