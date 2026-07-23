"use client";

import { motion } from "framer-motion";

const socialProviders = [
  { name: "Google" },
  { name: "GitHub" },
  { name: "Microsoft" },
];

export function LoginSocial() {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.4, delay: 0.15 }}
      className="flex flex-col items-center gap-5 w-full"
    >
      <div className="text-center">
        <p className="text-sm font-semibold text-[var(--foreground)]">
          Or continue with
        </p>
        <p className="text-xs text-[var(--muted-foreground)] mt-1">
          Use your existing account
        </p>
      </div>

      <div className="flex flex-col gap-3 w-full">
        {socialProviders.map((provider, i) => (
          <motion.button
            key={provider.name}
            initial={{ opacity: 0, x: -15, filter: "blur(4px)" }}
            animate={{ opacity: 1, x: 0, filter: "blur(0px)" }}
            transition={{ duration: 0.35, delay: 0.2 + i * 0.1, ease: "easeOut" }}
            whileHover={{
              scale: 1.03,
              borderColor: "var(--primary)",
              transition: { duration: 0.15 },
            }}
            whileTap={{ scale: 0.97 }}
            type="button"
            className="flex items-center justify-center gap-2 h-10 rounded-lg border border-[var(--border)] bg-[var(--card)] px-4 text-sm font-medium text-[var(--foreground)] hover:bg-[var(--muted)] hover:border-[var(--primary)]/30 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] glass dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]"
            aria-label={`Sign in with ${provider.name}`}
          >
            {provider.name}
          </motion.button>
        ))}
      </div>
    </motion.div>
  );
}
