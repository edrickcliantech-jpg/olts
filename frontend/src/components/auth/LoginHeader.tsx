"use client";

import { motion } from "framer-motion";
import Image from "next/image";
import { APP_NAME, APP_SUBTITLE } from "@/constants";

export function LoginHeader() {
  return (
    <motion.div
      initial={{ opacity: 0, y: -20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, ease: "easeOut" }}
      className="flex flex-col items-center gap-3"
    >
      <div className="relative">
        <motion.span
          animate={{ scale: [1, 1.15, 1], opacity: [0.4, 0.2, 0.4] }}
          transition={{ duration: 2.5, repeat: Infinity, ease: "easeInOut" }}
          className="absolute inset-0 rounded-xl bg-[var(--primary)] blur-md sm:rounded-2xl"
        />
        <div className="relative flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--primary)] shadow-lg shadow-[var(--primary)]/25 sm:h-14 sm:w-14 sm:rounded-2xl">
          <Image
            src="/logo.svg"
            alt={`${APP_NAME} logo`}
            width={24}
            height={24}
            className="sm:w-7 sm:h-7"
            priority
          />
        </div>
      </div>
      <div className="text-center">
        <motion.h1
          initial={{ opacity: 0, y: 5 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.15 }}
          className="text-xl font-bold tracking-tight text-[var(--foreground)] sm:text-2xl"
        >
          {APP_NAME}
        </motion.h1>
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.5, delay: 0.25 }}
          className="text-xs text-[var(--muted-foreground)] sm:text-sm"
        >
          {APP_SUBTITLE}
        </motion.p>
      </div>
    </motion.div>
  );
}
