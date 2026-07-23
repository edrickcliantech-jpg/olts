"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { AccentContext } from "@/contexts/AccentContext";
import type { AccentColor } from "@/types";
import { STORAGE_KEYS } from "@/constants";

export function AccentProvider({ children }: { children: ReactNode }) {
  const [accent, setAccentState] = useState<AccentColor>(() => {
    if (typeof window !== "undefined") {
      const stored = localStorage.getItem(STORAGE_KEYS.ACCENT_COLOR) as AccentColor | null;
      return stored || "blue";
    }
    return "blue";
  });

  useEffect(() => {
    document.documentElement.setAttribute("data-accent", accent);
  }, [accent]);

  const setAccent = useCallback((color: AccentColor) => {
    setAccentState(color);
    localStorage.setItem(STORAGE_KEYS.ACCENT_COLOR, color);
  }, []);

  return (
    <AccentContext.Provider value={{ accent, setAccent }}>
      {children}
    </AccentContext.Provider>
  );
}
