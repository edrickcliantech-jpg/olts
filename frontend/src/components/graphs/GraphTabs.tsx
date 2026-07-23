"use client";

import { cn } from "@/lib/utils";
import type { GraphTab } from "@/types";

const TABS: { value: GraphTab; label: string }[] = [
  { value: "graphs", label: "Graphs" },
  { value: "olt", label: "OLT" },
  { value: "uplink", label: "Uplink" },
  { value: "pon", label: "PON" },
  { value: "traffic", label: "Traffic" },
  { value: "signal", label: "Signal" },
];

interface GraphTabsProps {
  active: GraphTab;
  onChange: (tab: GraphTab) => void;
}

export function GraphTabs({ active, onChange }: GraphTabsProps) {
  return (
    <div className="flex gap-1 p-1 rounded-xl border border-[var(--border)] bg-[var(--card)]">
      {TABS.map((tab) => (
        <button
          key={tab.value}
          onClick={() => onChange(tab.value)}
          className={cn(
            "px-3 py-1.5 text-xs font-medium rounded-lg transition-all duration-200",
            active === tab.value
              ? "bg-[var(--primary)] text-white shadow-sm"
              : "text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--muted)]"
          )}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}
