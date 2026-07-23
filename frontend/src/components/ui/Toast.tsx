"use client";

import { motion, AnimatePresence } from "framer-motion";
import { CheckCircle } from "lucide-react";

interface ToastProps {
  show: boolean;
  message: string;
}

export function Toast({ show, message }: ToastProps) {
  return (
    <AnimatePresence>
      {show && (
        <motion.div
          initial={{ opacity: 0, y: -24, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -24, scale: 0.9 }}
          transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
          className="fixed top-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2.5 rounded-xl border border-green-500/30 bg-green-500/10 px-5 py-3 shadow-xl backdrop-blur-xl"
        >
          <CheckCircle size={18} className="text-green-500 shrink-0" />
          <span className="text-sm font-medium text-green-500">{message}</span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
