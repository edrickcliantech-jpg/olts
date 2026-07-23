"use client";

import { type ReactNode } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import { X } from "lucide-react";

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  size?: "sm" | "md" | "lg";
  disableClose?: boolean;
}

const sizeMap = {
  sm: "md:inset-[20%]",
  md: "md:inset-[15%]",
  lg: "md:inset-[10%]",
};

export function Modal({ open, onClose, title, children, size = "md", disableClose = false }: ModalProps) {
  if (typeof document === "undefined") return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className={`fixed inset-0 bg-black/20 backdrop-blur-sm z-[60] ${disableClose ? "pointer-events-none" : ""}`}
            onClick={disableClose ? undefined : onClose}
            aria-hidden="true"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 20 }}
            transition={{ duration: 0.25, ease: "easeOut" }}
            className={`fixed inset-4 ${sizeMap[size]} z-[70] rounded-xl border border-[var(--border)] bg-[var(--card)] shadow-2xl overflow-y-auto`}
            role="dialog"
            aria-label={title}
          >
            <div className="p-6 max-w-3xl mx-auto">
              <div className="flex items-center justify-between mb-6">
                <h1 className="text-lg font-semibold text-[var(--foreground)]">{title}</h1>
                <button onClick={onClose} disabled={disableClose} className="p-2 rounded-xl hover:bg-red-500/10 transition-colors disabled:opacity-30">
                  <X size={18} className="text-red-400" />
                </button>
              </div>
              {children}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>,
    document.body
  );
}
