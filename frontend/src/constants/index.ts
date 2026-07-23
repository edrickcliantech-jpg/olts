import type { AccentColor } from "@/types";

export const APP_NAME = "OLT Manager";
export const APP_SUBTITLE = "ISP Management System";

export const ACCENT_COLORS: {
  value: AccentColor;
  label: string;
  hex: string;
}[] = [
  { value: "blue", label: "Blue", hex: "#3b82f6" },
  { value: "green", label: "Green", hex: "#10b981" },
  { value: "purple", label: "Purple", hex: "#8b5cf6" },
  { value: "pink", label: "Pink", hex: "#ec4899" },
  { value: "orange", label: "Orange", hex: "#f97316" },
];

export const STORAGE_KEYS = {
  ACCENT_COLOR: "accent-color",
} as const;

export const SETTINGS_PANEL_ID = "settings-panel";
export const LOGIN_FORM_ID = "login-form";
