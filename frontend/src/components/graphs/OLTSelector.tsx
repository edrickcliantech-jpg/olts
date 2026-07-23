"use client";

import { useState, useRef, useEffect } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import type { OLTRecord } from "@/types";

interface OLTSelectorProps {
  olts: OLTRecord[];
  selectedId: number | null;
  onlineStatus: Record<number, boolean>;
  onChange: (oltId: number) => void;
}

export function OLTSelector({ olts, selectedId, onlineStatus, onChange }: OLTSelectorProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const selected = olts.find((o) => o.id === selectedId);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((p) => !p)}
        className="flex items-center gap-2 text-sm border border-[var(--border)] rounded-xl px-3 py-2 bg-[var(--card)] hover:bg-[var(--muted)] transition-colors min-w-[180px]"
      >
        <span
          className={`inline-block w-2 h-2 rounded-full shrink-0 ${
            selected && onlineStatus[selected.id]
              ? "bg-emerald-400"
              : selected && onlineStatus[selected.id] === false
                ? "bg-red-400"
                : "bg-gray-500"
          }`}
        />
        <span className="text-[var(--foreground)] flex-1 text-left">
          {selected ? selected.name || selected.host : "Select OLT"}
        </span>
        <ChevronDown size={14} className="text-[var(--muted-foreground)]" />
      </button>

      {open && (
        <div className="absolute top-full left-0 mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] shadow-xl z-50 overflow-hidden glass dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
          {olts.map((olt) => (
            <button
              key={olt.id}
              onClick={() => {
                onChange(olt.id);
                setOpen(false);
              }}
              className={cn(
                "flex w-full items-center gap-2 px-3 py-2 text-xs text-left transition-colors",
                selectedId === olt.id
                  ? "text-[var(--primary)] bg-[var(--primary)]/10"
                  : "text-[var(--muted-foreground)] hover:bg-[var(--muted)]"
              )}
            >
              <span
                className={`inline-block w-1.5 h-1.5 rounded-full shrink-0 ${
                  onlineStatus[olt.id] ? "bg-emerald-400" : onlineStatus[olt.id] === false ? "bg-red-400" : "bg-gray-500"
                }`}
              />
              <span className="truncate flex-1">{olt.name || olt.host}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
