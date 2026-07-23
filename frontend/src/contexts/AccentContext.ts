"use client";

import { createContext } from "react";
import type { AccentColor } from "@/types";

export interface AccentContextValue {
  accent: AccentColor;
  setAccent: (color: AccentColor) => void;
}

export const AccentContext = createContext<AccentContextValue | undefined>(
  undefined
);
