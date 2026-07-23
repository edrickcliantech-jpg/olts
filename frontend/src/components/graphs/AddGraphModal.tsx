"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X } from "lucide-react";

interface AddGraphModalProps {
  open: boolean;
  onClose: () => void;
  onAdd: (label: string, command: string, regex: string) => void;
}

export function AddGraphModal({ open, onClose, onAdd }: AddGraphModalProps) {
  const [label, setLabel] = useState("");
  const [command, setCommand] = useState("");
  const [regex, setRegex] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!label.trim() || !command.trim() || !regex.trim()) return;
    onAdd(label.trim(), command.trim(), regex.trim());
    setLabel("");
    setCommand("");
    setRegex("");
  };

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 z-[80]"
            onClick={onClose}
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="fixed inset-0 z-[90] flex items-center justify-center p-4"
          >
            <div className="w-full max-w-md rounded-2xl border border-[var(--border)] bg-[var(--card)] p-6 shadow-2xl">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-semibold text-[var(--foreground)]">Add Graph</h2>
                <button onClick={onClose} className="p-1 rounded-lg hover:bg-[var(--muted)] transition-colors">
                  <X size={16} className="text-[var(--muted-foreground)]" />
                </button>
              </div>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="text-[11px] uppercase tracking-wider text-[var(--muted-foreground)]/70 font-medium">Label</label>
                  <input
                    value={label}
                    onChange={(e) => setLabel(e.target.value)}
                    placeholder="e.g. CPU Usage"
                    className="mt-1 w-full px-3 py-2 rounded-xl border border-[var(--border)] bg-[var(--background)] text-sm text-[var(--foreground)] placeholder:text-[var(--muted-foreground)]/40 focus:outline-none focus:ring-2 focus:ring-[var(--ring)] transition-all"
                  />
                </div>
                <div>
                  <label className="text-[11px] uppercase tracking-wider text-[var(--muted-foreground)]/70 font-medium">Command</label>
                  <input
                    value={command}
                    onChange={(e) => setCommand(e.target.value)}
                    placeholder="e.g. display cpu 0/6"
                    className="mt-1 w-full px-3 py-2 rounded-xl border border-[var(--border)] bg-[var(--background)] text-sm text-[var(--foreground)] placeholder:text-[var(--muted-foreground)]/40 focus:outline-none focus:ring-2 focus:ring-[var(--ring)] transition-all font-mono"
                  />
                </div>
                <div>
                  <label className="text-[11px] uppercase tracking-wider text-[var(--muted-foreground)]/70 font-medium">Regex</label>
                  <input
                    value={regex}
                    onChange={(e) => setRegex(e.target.value)}
                    placeholder="e.g. CPU\s+usage\s*:\s*(\d+)"
                    className="mt-1 w-full px-3 py-2 rounded-xl border border-[var(--border)] bg-[var(--background)] text-sm text-[var(--foreground)] placeholder:text-[var(--muted-foreground)]/40 focus:outline-none focus:ring-2 focus:ring-[var(--ring)] transition-all font-mono"
                  />
                  <p className="mt-1 text-[10px] text-[var(--muted-foreground)]/50">
                    Use a capture group <code className="text-[var(--primary)]">(...)</code> to extract the numeric value from the output.
                  </p>
                </div>
                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="flex-1 px-4 py-2 rounded-xl border border-[var(--border)] text-sm text-[var(--muted-foreground)] hover:bg-[var(--muted)] transition-all"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={!label.trim() || !command.trim() || !regex.trim()}
                    className="flex-1 px-4 py-2 rounded-xl bg-[var(--primary)] text-sm text-white font-medium hover:opacity-90 disabled:opacity-30 disabled:cursor-not-allowed transition-all"
                  >
                    Add
                  </button>
                </div>
              </form>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
