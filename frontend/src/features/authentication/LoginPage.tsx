"use client";

import { useEffect, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import Image from "next/image";
import { LoginCard } from "@/components/auth/LoginCard";
import { SettingsPanel } from "@/components/settings/SettingsPanel";
import { AnimatedBackground } from "@/components/ui/AnimatedBackground";
import { Toast } from "@/components/ui/Toast";
import { SplashScreen } from "@/components/ui/SplashScreen";
import { APP_NAME } from "@/constants";
import { useAuth } from "@/hooks/useAuth";

type TransitionState = "idle" | "toast" | "exiting" | "redirected";

export function LoginPage() {
  const router = useRouter();
  const { isAuthenticated, isLoading } = useAuth();
  const [splashDone, setSplashDone] = useState(false);
  const [transition, setTransition] = useState<TransitionState>("idle");
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    const t = setTimeout(() => setSplashDone(true), 1000);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (isLoading || !isAuthenticated || transition !== "idle") return;

    setTransition("toast");
    const t1 = setTimeout(() => setTransition("exiting"), 800);
    const t2 = setTimeout(() => {
      setTransition("redirected");
      router.push("/dashboard");
    }, 1300);
    timersRef.current = [t1, t2];
  }, [isAuthenticated, isLoading, transition, router]);

  useEffect(() => {
    return () => {
      timersRef.current.forEach(clearTimeout);
    };
  }, []);

  if (isLoading) {
    return <SplashScreen />;
  }

  return (
    <div
      className="relative flex h-screen flex-col overflow-hidden"
      style={{ isolation: "isolate" }}
    >
      <AnimatedBackground />

      <AnimatePresence mode="wait">
        {!splashDone ? (
          <motion.div
            key="splash"
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
            className="absolute inset-0 flex flex-col items-center justify-center"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.6, ease: "easeOut" }}
              className="flex flex-col items-center gap-4"
            >
              <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-[var(--primary)]">
                <Image src="/logo.svg" alt="Logo" width={28} height={28} />
              </div>
              <motion.p
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.3 }}
                className="text-lg font-semibold text-[var(--foreground)]"
              >
                {APP_NAME}
              </motion.p>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.5, delay: 0.6 }}
                className="h-1 w-16 rounded-full bg-[var(--primary)]/30 overflow-hidden"
              >
                <motion.div
                  animate={{ x: ["-100%", "100%"] }}
                  transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                  className="h-full w-full rounded-full bg-[var(--primary)]"
                />
              </motion.div>
            </motion.div>
          </motion.div>
        ) : (
          <motion.div
            key="login-content"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
            className="relative flex flex-1 flex-col"
          >
            <Toast show={transition === "toast"} message="Logged in successfully" />

            <AnimatePresence mode="wait">
              {transition !== "redirected" && (
                <motion.div
                  key="content"
                  exit={{ opacity: 0, scale: 0.95, y: -10 }}
                  transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                  className="relative flex flex-1 flex-col"
                >
                  <header className="flex items-center justify-between px-4 py-4 sm:px-6 sm:py-5 lg:px-8 lg:py-6">
                    <motion.div
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.4, delay: 0.1 }}
                      className="flex items-center gap-2"
                    >
                      <motion.span
                        animate={{ scale: [1, 1.2, 1] }}
                        transition={{ duration: 2, repeat: Infinity }}
                        className="relative flex h-2 w-2"
                      >
                        <span className="absolute inset-0 rounded-full bg-green-500 animate-ping opacity-75" />
                        <span className="relative inline-flex h-2 w-2 rounded-full bg-green-500" />
                      </motion.span>
                      <span className="text-xs font-medium text-[var(--muted-foreground)]">
                        OLT Manager v1.0
                      </span>
                    </motion.div>
                  </header>

                  <main className="flex flex-1 items-center justify-center px-4">
                    <motion.div
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.5, delay: 0.15, ease: "easeOut" }}
                    >
                      <LoginCard />
                    </motion.div>
                  </main>

                  <footer className="py-4">
                    <motion.p
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ duration: 0.6, delay: 0.3 }}
                      className="text-center text-xs text-[var(--muted-foreground)]"
                    >
                      &copy; {new Date().getFullYear()} OLT Manager. All rights reserved.
                    </motion.p>
                  </footer>
                </motion.div>
              )}
            </AnimatePresence>

            {(transition === "exiting" || transition === "redirected") && (
              <SplashScreen />
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <SettingsPanel />
    </div>
  );
}
