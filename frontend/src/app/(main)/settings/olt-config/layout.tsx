"use client";

import { motion } from "framer-motion";
import { useAuth } from "@/hooks/useAuth";
import { usePathname } from "next/navigation";
import { Server, Terminal, Database } from "lucide-react";

const PAGE_META: Record<string, { icon: typeof Server; title: string; subtitle: string }> = {
  "/settings/olt-config/olts": { icon: Server, title: "OLTs", subtitle: "Manage OLT devices" },
  "/settings/olt-config/commands": { icon: Terminal, title: "Commands", subtitle: "Manage CLI command sequences" },
  "/settings/olt-config/olt-plan-config": { icon: Database, title: "Plan Config", subtitle: "Manage bandwidth plans" },
};

export default function OltConfigLayout({ children }: { children: React.ReactNode }) {
  const { user: currentUser, fullAccess } = useAuth();
  const pathname = usePathname();

  const isAdmin = currentUser?.role === "admin" || fullAccess;

  if (!currentUser) return null;

  if (!isAdmin) {
    return (
      <div className="flex items-center gap-2 py-8 text-xs text-[var(--muted-foreground)]/70 justify-center">
        <span>Only administrators can manage OLT configuration.</span>
      </div>
    );
  }

  const meta = PAGE_META[pathname] || { icon: Server, title: "OLT Configuration", subtitle: "" };
  const Icon = meta.icon;

  return (
    <div className="space-y-6">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
        className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-6 glass"
      >
        <div className="flex items-center gap-2 mb-6">
          <div className="w-8 h-8 rounded-lg bg-[var(--primary)]/10 flex items-center justify-center">
            <Icon size={16} className="text-[var(--primary)]" />
          </div>
          <div>
            <h1 className="text-sm font-semibold text-[var(--foreground)]">{meta.title}</h1>
            {meta.subtitle && <p className="text-[10px] text-[var(--muted-foreground)]/50">{meta.subtitle}</p>}
          </div>
        </div>

        {children}
      </motion.div>
    </div>
  );
}
