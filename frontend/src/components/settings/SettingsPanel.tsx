"use client";

import { motion, AnimatePresence } from "framer-motion";
import { Settings, Sun, Moon, Monitor, Check } from "lucide-react";
import { useSettings } from "@/hooks/useSettings";
import { useAccent } from "@/hooks/useAccent";
import { ACCENT_COLORS } from "@/constants";
import { cn } from "@/lib/utils";
import type { ThemeMode, AccentColor } from "@/types";

const themes: { value: ThemeMode; label: string; icon: typeof Sun }[] = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
];

export function SettingsPanel() {
  const { settings, updateTheme, isOpen, setIsOpen } = useSettings();
  const { accent, setAccent } = useAccent();

  return (
    <>
      <motion.button
        whileHover={{ scale: 1.08 }}
        whileTap={{ scale: 0.92 }}
        onClick={() => setIsOpen(!isOpen)}
        animate={{ scale: [1, 1.04, 1] }}
        transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
        className="fixed top-4 right-4 z-50 flex h-10 w-10 items-center justify-center rounded-full bg-[var(--primary)] text-white shadow-lg shadow-[var(--primary)]/30 hover:bg-[var(--primary-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] focus-visible:ring-offset-2 sm:top-6 sm:right-6 lg:top-8 lg:right-8"
        aria-label="Open settings"
      >
        <motion.span
          animate={isOpen ? { rotate: 45 } : { rotate: 360 }}
          transition={isOpen
            ? { duration: 0.4, ease: [0.16, 1, 0.3, 1] }
            : { duration: 6, repeat: Infinity, ease: "linear" }
          }
          style={{ display: "flex" }}
        >
          <Settings size={20} />
        </motion.span>
      </motion.button>

      <AnimatePresence>
        {isOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-40 bg-black/20 backdrop-blur-sm"
              onClick={() => setIsOpen(false)}
              aria-hidden="true"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: -10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: -10 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              className="fixed top-16 right-4 z-50 w-72 rounded-xl border border-[var(--border)] bg-[var(--card)] p-5 shadow-xl glass dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] sm:top-20 sm:right-6 lg:top-22 lg:right-8"
              role="dialog"
              aria-label="Settings panel"
            >
              <div className="space-y-5">
                <div>
                  <h3 className="text-sm font-semibold text-[var(--foreground)] mb-3">
                    Appearance
                  </h3>
                  <div className="grid grid-cols-3 gap-2">
                    {themes.map(({ value, label, icon: Icon }) => {
                      const isActive = settings.theme === value;
                      return (
                        <button
                          key={value}
                          onClick={() => updateTheme(value)}
                          className={cn(
                            "relative flex flex-col items-center gap-2 rounded-xl border-2 p-3 transition-all duration-200",
                            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]",
                            isActive
                              ? "border-[var(--primary)] bg-[var(--primary)]/10"
                              : "border-[var(--border)] hover:bg-[var(--muted)]"
                          )}
                          aria-label={`${label} theme`}
                          aria-pressed={isActive}
                        >
                          {value === "system" ? (
                            <div
                              className={cn(
                                "relative flex h-10 w-full items-center justify-center rounded-lg overflow-hidden",
                                isActive && "ring-2 ring-offset-2 ring-[var(--ring)]"
                              )}
                              style={{
                                background: "linear-gradient(135deg, #f0f2f5 50%, #0f1115 50%)",
                              }}
                            >
                              <Monitor size={20} className="relative z-10 text-white drop-shadow-md" />
                            </div>
                          ) : (
                            <div
                              className={cn(
                                "flex h-10 w-full items-center justify-center rounded-lg",
                                value === "light" && "bg-[#f0f2f5]",
                                value === "dark" && "bg-[#0f1115]"
                              )}
                            >
                              <Icon
                                size={20}
                                className={
                                  isActive
                                    ? "text-[var(--primary)]"
                                    : "text-[var(--muted-foreground)]"
                                }
                              />
                            </div>
                          )}
                          <div className="flex items-center gap-1">
                            <span
                              className={cn(
                                "text-xs font-medium",
                                isActive && value !== "system"
                                  ? "text-[var(--primary)]"
                                  : "text-[var(--muted-foreground)]"
                              )}
                            >
                              {label}
                            </span>
                          </div>

                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <h3 className="text-sm font-semibold text-[var(--foreground)] mb-3">
                    Accent Color
                  </h3>
                  <div className="grid grid-cols-5 gap-2">
                    {ACCENT_COLORS.map(({ value, hex, label }) => (
                      <button
                        key={value}
                        onClick={() => {
                          setAccent(value as AccentColor);
                          updateTheme(settings.theme);
                        }}
                        className={cn(
                          "relative flex h-9 w-full items-center justify-center rounded-lg transition-all duration-200",
                          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]",
                          accent === value && "ring-2 ring-offset-2 ring-[var(--ring)]"
                        )}
                        style={{ backgroundColor: hex }}
                        aria-label={`${label} accent`}
                        aria-pressed={accent === value}
                      >
                        {accent === value && (
                          <Check size={14} className="text-white" />
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
