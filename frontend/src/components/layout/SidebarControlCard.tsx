"use client";

import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Settings2 } from "lucide-react";
import { cn } from "@/lib/utils";

type SidebarMode = "hover" | "expanded";

const SIDEBAR_MODE_LABELS: Record<SidebarMode, string> = {
  hover: "Auto (Hover)",
  expanded: "Always Expanded",
};

export function SidebarControlCard() {
  const [showSettings, setShowSettings] = useState(false);
  const [sidebarMode, setSidebarMode] = useState<SidebarMode>(() => {
    if (typeof window === "undefined") return "hover";
    return (localStorage.getItem("sidebar_mode") as SidebarMode) || "hover";
  });
  const cardRef = useRef<HTMLDivElement>(null);

  const setMode = (newMode: SidebarMode) => {
    setSidebarMode(newMode);
    localStorage.setItem("sidebar_mode", newMode);
    window.dispatchEvent(new CustomEvent("sidebar-mode-change", { detail: newMode }));
  };

  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent<SidebarMode>).detail;
      if (detail) setSidebarMode(detail);
    };
    window.addEventListener("sidebar-mode-change", handler);
    return () => window.removeEventListener("sidebar-mode-change", handler);
  }, []);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (cardRef.current && !cardRef.current.contains(e.target as Node)) {
        setShowSettings(false);
      }
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  return (
    <div
      ref={cardRef}
      className="fixed left-6 top-8 z-40 flex flex-col items-center rounded-xl border border-[var(--border)] bg-[var(--background)]/60 p-1"
    >
      <motion.button
        type="button"
        onClick={() => setShowSettings((p) => !p)}
        animate={{
          scale: showSettings ? [1, 1.25, 1] : [1, 1.15, 1, 1.15, 1],
          rotate: showSettings ? 90 : [0, 90, 180, 270, 360],
        }}
        transition={{
          duration: showSettings ? 0.5 : 3,
          repeat: showSettings ? 0 : Infinity,
          ease: "easeInOut",
          times: showSettings ? [0, 0.4, 1] : [0, 0.2, 0.45, 0.7, 1],
        }}
        whileHover={{ scale: 1.15 }}
        className={cn(
          "flex h-10 w-10 items-center justify-center rounded-xl transition-colors",
          showSettings
            ? "bg-[var(--primary)]/15 text-[var(--primary)]"
            : "text-[var(--muted-foreground)] hover:bg-[var(--muted)] hover:text-[var(--foreground)]"
        )}
        title="Sidebar settings"
      >
        <Settings2 size={18} />
      </motion.button>

      <AnimatePresence>
        {showSettings && (
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.9 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="absolute top-full left-0 mt-2 w-44 rounded-xl border border-[var(--border)] bg-[var(--card)] shadow-2xl p-1 z-50"
          >
            {(Object.keys(SIDEBAR_MODE_LABELS) as SidebarMode[]).map((m) => (
              <motion.button
                key={m}
                onClick={() => { setMode(m); setShowSettings(false); }}
                initial={{ opacity: 0, x: -4 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: Object.keys(SIDEBAR_MODE_LABELS).indexOf(m) * 0.05 }}
                className={cn(
                  "w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-medium transition-colors text-left",
                  sidebarMode === m
                    ? "bg-[var(--primary)]/10 text-[var(--primary)]"
                    : "text-[var(--muted-foreground)] hover:bg-[var(--muted)] hover:text-[var(--foreground)]"
                )}
              >
                {m === "hover" && (
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7 3 9 3 9h6s3-2 3-9z"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>
                )}
                {m === "expanded" && (
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><line x1="9" y1="3" x2="9" y2="21"/></svg>
                )}
                {SIDEBAR_MODE_LABELS[m]}
              </motion.button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
