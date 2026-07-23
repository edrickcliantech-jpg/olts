"use client";

import { Users } from "lucide-react";
import { motion } from "framer-motion";

export default function SubscribersPage() {
  return (
    <div className="space-y-6">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
        className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-6 glass"
      >
        <div className="flex items-center gap-2 mb-4">
          <div className="w-8 h-8 rounded-lg bg-[var(--primary)]/10 flex items-center justify-center">
            <Users size={16} className="text-[var(--primary)]" />
          </div>
          <div>
            <h1 className="text-sm font-semibold text-[var(--foreground)]">Subscribers</h1>
            <p className="text-[10px] text-[var(--muted-foreground)]/50">Subscriber management overview</p>
          </div>
        </div>
        <div className="flex items-center justify-center py-12 text-xs text-[var(--muted-foreground)]/50 italic">
          Subscriber management page coming soon.
        </div>
      </motion.div>
    </div>
  );
}
