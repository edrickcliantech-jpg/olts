"use client";

import type { ReactNode } from "react";
import { motion } from "framer-motion";
import { Sidebar } from "./Sidebar";
import { DashboardHeader } from "./DashboardHeader";
import { SettingsPanel } from "@/components/settings/SettingsPanel";
import { CLIButton } from "@/components/layout/CLIButton";
import { AnimatedBackground } from "@/components/ui/AnimatedBackground";
import { SidebarControlCard } from "./SidebarControlCard";

interface DashboardShellProps {
  children: ReactNode;
}

export function DashboardShell({ children }: DashboardShellProps) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}
      className="relative flex flex-col h-screen bg-[var(--background)] overflow-hidden font-mono"
      style={{ isolation: "isolate" }}
    >
      <AnimatedBackground />
      <SidebarControlCard />
      <div className="flex flex-col w-[80%] mx-auto flex-1 gap-4 pb-6 pt-6 overflow-hidden">
        <div>
          <DashboardHeader />
        </div>
        <div className="flex flex-1 min-h-0 gap-4">
          <Sidebar />
          <div
            className="flex-1 flex flex-col rounded-2xl border border-[var(--border)] bg-[var(--card)]/85 p-6 backdrop-blur-sm overflow-y-auto"
          >
            {children}
          </div>
        </div>
      </div>
      <SettingsPanel />
      <CLIButton />
    </motion.div>
  );
}
