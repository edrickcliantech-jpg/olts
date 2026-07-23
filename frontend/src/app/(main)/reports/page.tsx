"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, ChevronDown } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

const REPORT_TYPES = [
  { label: "Daily Reports", href: "/reports/daily" },
  { label: "Monthly Reports", href: "/reports/monthly" },
  { label: "Annual Reports", href: "/reports/annual" },
];

export default function ReportsPage() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const current = REPORT_TYPES.find((r) => pathname === r.href) || REPORT_TYPES[0];

  return (
    <div className="flex flex-col items-center justify-center h-full gap-6 text-[var(--muted-foreground)]">
      <div className="flex items-center gap-2">
        <BarChart3 size={20} className="text-[var(--primary)]" />
        <span className="text-sm font-medium">Reports</span>
      </div>
      <div className="relative">
        <button
          type="button"
          onClick={() => setOpen((p) => !p)}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--card)] text-sm text-[var(--foreground)] hover:bg-[var(--muted)] transition-all min-w-[200px]"
        >
          <span className="flex-1 text-left">{current.label}</span>
          <ChevronDown size={14} className={`text-[var(--muted-foreground)] transition-transform duration-200 ${open ? "rotate-180" : ""}`} />
        </button>
        <AnimatePresence>
          {open && (
            <motion.div
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.15 }}
              className="absolute top-full left-0 right-0 mt-1 rounded-xl border border-[var(--border)] bg-[var(--card)] shadow-xl z-50 overflow-hidden"
            >
              {REPORT_TYPES.map((r) => (
                <Link
                  key={r.href}
                  href={r.href}
                  onClick={() => setOpen(false)}
                  className={`block px-4 py-2.5 text-sm transition-colors ${
                    pathname === r.href
                      ? "text-[var(--primary)] bg-[var(--primary)]/10"
                      : "text-[var(--foreground)] hover:bg-[var(--muted)]"
                  }`}
                >
                  {r.label}
                </Link>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
