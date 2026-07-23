"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { ArrowRight, Sparkles, X } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { LoginHeader } from "./LoginHeader";
import { LoginForm } from "./LoginForm";
import { LoginSocial } from "./LoginSocial";
import { cn } from "@/lib/utils";

function getWidths() {
  if (typeof window === "undefined") return { collapsed: 400, expanded: 640 };
  const vw = window.innerWidth;
  return {
    collapsed: Math.max(320, Math.min(550, vw >= 1536 ? 520 : vw >= 1280 ? 480 : vw >= 1024 ? 440 : 400)),
    expanded: Math.max(480, Math.min(840, vw >= 1536 ? 840 : vw >= 1280 ? 760 : vw >= 1024 ? 700 : 640)),
  };
}

export function LoginCard() {
  const [expanded, setExpanded] = useState(false);
  const [widths] = useState(getWidths);

  return (
    <motion.div
      suppressHydrationWarning
      initial={{ opacity: 0, scale: 0.95, width: widths.collapsed }}
      animate={{
        opacity: 1,
        scale: 1,
        width: expanded ? widths.expanded : widths.collapsed,
      }}
      transition={{
        duration: 0.5,
        ease: [0.16, 1, 0.3, 1],
      }}
      className="mx-auto"
    >
      <Card
        className={cn(
          "w-full shadow-xl shadow-[var(--border)]/50 dark:shadow-black/20",
          "md:flex md:overflow-hidden"
        )}
      >
        <div className="flex-1 min-w-0 p-5 space-y-5 sm:p-6 sm:space-y-6">
          <LoginHeader />

          <LoginForm />

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.5 }}
            className="hidden md:flex flex-col items-center"
          >
            <div className="relative w-full">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t border-[var(--border)]" />
              </div>
              <div className="relative flex justify-center">
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => setExpanded(!expanded)}
                  className={cn(
                    "inline-flex items-center gap-2 bg-[var(--card)] px-4 py-2 rounded-full border border-dashed border-[var(--border)] text-xs font-medium text-[var(--muted-foreground)] hover:border-[var(--primary)]/40 hover:text-[var(--primary)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] relative glass dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]",
                    expanded && "border-[var(--primary)]/40 text-[var(--primary)]"
                  )}
                  aria-label={expanded ? "Hide alternative methods" : "Show alternative login methods"}
                >
                  <motion.span
                    animate={{ rotate: expanded ? 45 : 0 }}
                    transition={{ duration: 0.3 }}
                    className="flex"
                  >
                    {expanded ? <X size={14} /> : <Sparkles size={14} />}
                  </motion.span>
                  <span>3 more methods</span>
                  <motion.span
                    animate={{ x: expanded ? 0 : 3 }}
                    transition={{ repeat: expanded ? 0 : Infinity, repeatDelay: expanded ? 0 : 1.5, duration: 0.8 }}
                  >
                    <ArrowRight size={14} className={cn(expanded && "rotate-180")} />
                  </motion.span>

                  {!expanded && (
                    <motion.span
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      transition={{ delay: 1, type: "spring" }}
                      className="absolute -top-1.5 -right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-[var(--primary)] text-[8px] font-bold text-white"
                    >
                      3
                    </motion.span>
                  )}
                </motion.button>
              </div>
            </div>
          </motion.div>
        </div>

        <motion.div
          animate={{
            width: expanded ? Math.round(widths.expanded * 0.375) : 0,
            borderInlineStartWidth: expanded ? 1 : 0,
          }}
          transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
          className="hidden md:block overflow-hidden flex-shrink-0 border-[var(--border)]"
          style={{ borderInlineStartStyle: "solid" }}
        >
          <motion.div
            animate={{
              opacity: expanded ? 1 : 0,
              x: expanded ? 0 : -8,
            }}
            transition={{
              duration: 0.35,
              delay: expanded ? 0.2 : 0,
              ease: "easeOut",
            }}
            className="h-full p-5 sm:p-6 flex items-center"
          >
            <LoginSocial />
          </motion.div>
        </motion.div>

        <div className="md:hidden p-5 pt-0 sm:p-6 sm:pt-0">
          <div className="pt-5 border-t border-[var(--border)]">
            <LoginSocial />
          </div>
        </div>
      </Card>
    </motion.div>
  );
}
