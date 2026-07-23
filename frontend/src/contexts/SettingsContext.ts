"use client";

import { createContext } from "react";
import type { Settings, ThemeMode } from "@/types";

export interface SettingsContextValue {
  settings: Settings;
  updateTheme: (theme: ThemeMode) => void;
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
}

export const SettingsContext = createContext<SettingsContextValue | undefined>(
  undefined
);
