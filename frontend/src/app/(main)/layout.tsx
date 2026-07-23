"use client";

import { useEffect, useState, useRef, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { Toast } from "@/components/ui/Toast";
import { SplashScreen } from "@/components/ui/SplashScreen";
import { useAuth } from "@/hooks/useAuth";
import { RouteGuard } from "@/components/auth/RouteGuard";

export default function MainGroupLayout({
  children,
}: {
  children: ReactNode;
}) {
  const router = useRouter();
  const { isAuthenticated, isLoading, loggingOut } = useAuth();
  const [phase, setPhase] = useState<"splash" | "entering" | "entered" | "leaving">("splash");
  const wasAuth = useRef(isAuthenticated);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (isLoading) return;

    if (loggingOut && phase !== "leaving") {
      setPhase("leaving");
      timerRef.current = setTimeout(() => {
        router.push("/");
      }, 2800);
      return;
    }

    if (!isAuthenticated && !wasAuth.current && !loggingOut && phase !== "leaving") {
      router.push("/");
      return;
    }

    wasAuth.current = isAuthenticated;

    if (phase === "splash") {
      setPhase("entering");
      timerRef.current = setTimeout(() => {
        setPhase("entered");
      }, 1000);
    }
  }, [isAuthenticated, isLoading, loggingOut, phase, router]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  if (isLoading) {
    return <SplashScreen />;
  }

  if (!isAuthenticated && !loggingOut && phase !== "entering") return null;

  return (
    <>
      <Toast show={phase === "leaving"} message="Logging out..." />
      {phase === "entered" ? (
        <RouteGuard>
          <DashboardShell>{children}</DashboardShell>
        </RouteGuard>
      ) : (
        <SplashScreen />
      )}
    </>
  );
}
