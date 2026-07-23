"use client";

import { useRef, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { X } from "lucide-react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import type { GraphMetric, GraphDataPoint } from "@/types";

interface GraphCardProps {
  title: string;
  boardName: string;
  metric: GraphMetric;
  connected?: boolean;
  onDelete?: () => void;
}

function formatTime(ts: number) {
  const d = new Date(ts);
  return `${d.getHours().toString().padStart(2, "0")}:${d.getMinutes().toString().padStart(2, "0")}:${d.getSeconds().toString().padStart(2, "0")}`;
}

export function GraphCard({ title, boardName, metric, connected = true, onDelete }: GraphCardProps) {
  const chartData = metric.data.map((p) => ({
    time: formatTime(p.timestamp),
    value: p.value,
  }));

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
      className="relative flex flex-col rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5 glass dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]"
    >
      {onDelete && (
        <button
          onClick={(e) => { e.stopPropagation(); onDelete(); }}
          className="absolute top-3 right-3 p-1 rounded-lg hover:bg-[var(--muted)] transition-colors z-20"
        >
          <X size={14} className="text-[var(--muted-foreground)]/60 hover:text-red-400 transition-colors" />
        </button>
      )}
      <div className="flex items-center justify-between mb-4">
        <div>
          <span className="text-[10px] uppercase tracking-wider text-[var(--muted-foreground)]/60">
            {boardName}
          </span>
          <h3 className="text-sm font-semibold text-[var(--foreground)] mt-0.5">
            {title}
          </h3>
        </div>
        <div className="flex items-center gap-3 text-xs">
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: metric.color }} />
            <span className="text-[var(--muted-foreground)]">{metric.label}</span>
          </div>
        </div>
      </div>

      <div className="flex gap-4 mb-3 text-xs">
        <div>
          <span className="text-[var(--muted-foreground)]">Current</span>
          <p className="text-[var(--foreground)] font-semibold">
            {metric.current !== null ? `${metric.current}${metric.unit}` : "—"}
          </p>
        </div>
        <div>
          <span className="text-[var(--muted-foreground)]">Min</span>
          <p className="text-[var(--foreground)] font-semibold">
            {metric.min !== null ? `${metric.min}${metric.unit}` : "—"}
          </p>
        </div>
        <div>
          <span className="text-[var(--muted-foreground)]">Max</span>
          <p className="text-[var(--foreground)] font-semibold">
            {metric.max !== null ? `${metric.max}${metric.unit}` : "—"}
          </p>
        </div>
      </div>

      <div className="flex-1 min-h-[180px] relative">
        {!connected && chartData.length > 0 && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-[var(--background)]/60 backdrop-blur-sm rounded-lg">
            <div className="w-2 h-2 rounded-full bg-red-400 mb-2" />
            <span className="text-xs text-red-400/80 font-medium">Device offline</span>
            <span className="text-[10px] text-[var(--muted-foreground)] mt-0.5">Last data point shown</span>
          </div>
        )}
        {chartData.length < 2 ? (
          <div className="flex items-center justify-center h-full text-[var(--muted-foreground)] text-xs">
            {connected ? "Collecting data..." : "Waiting for connection..."}
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={180}>
            <LineChart data={chartData} margin={{ top: 4, right: 4, bottom: 4, left: -8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis
                dataKey="time"
                tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
                tickLine={false}
                axisLine={{ stroke: "var(--border)" }}
                interval="preserveStartEnd"
              />
              <YAxis
                tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
                tickLine={false}
                axisLine={false}
                width={32}
                domain={["auto", "auto"]}
              />
              <Tooltip
                contentStyle={{
                  background: "rgba(0,0,0,0.85)",
                  border: "1px solid var(--border)",
                  borderRadius: "8px",
                  fontSize: "12px",
                  color: "var(--foreground)",
                }}
                labelStyle={{ color: "var(--muted-foreground)" }}
              />
              <Line
                type="monotone"
                dataKey="value"
                stroke={metric.color}
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 4, fill: metric.color }}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>
    </motion.div>
  );
}

export function GraphCardSkeleton() {
  return (
    <div className="flex flex-col rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5 animate-pulse">
      <div className="h-3 w-20 bg-[var(--muted)] rounded mb-2" />
      <div className="h-4 w-32 bg-[var(--muted)] rounded mb-4" />
      <div className="flex gap-4 mb-3">
        {[1, 2, 3].map((i) => (
          <div key={i}>
            <div className="h-3 w-12 bg-[var(--muted)] rounded mb-1" />
            <div className="h-4 w-14 bg-[var(--muted)] rounded" />
          </div>
        ))}
      </div>
      <div className="h-[180px] bg-[var(--muted)] rounded" />
    </div>
  );
}

export function NotConfiguredCard({ title, boardName, onDelete }: { title: string; boardName: string; onDelete?: () => void }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
      className="relative flex flex-col rounded-2xl border border-dashed border-[var(--border)] bg-[var(--card)]/50 p-5 glass"
    >
      {onDelete && (
        <button
          onClick={(e) => { e.stopPropagation(); onDelete(); }}
          className="absolute top-3 right-3 p-1 rounded-lg hover:bg-[var(--muted)] transition-colors z-20"
        >
          <X size={14} className="text-[var(--muted-foreground)]/60 hover:text-red-400 transition-colors" />
        </button>
      )}
      <div className="flex items-center justify-between mb-4">
        <div>
          <span className="text-[10px] uppercase tracking-wider text-[var(--muted-foreground)]/60">
            {boardName}
          </span>
          <h3 className="text-sm font-semibold text-[var(--foreground)] mt-0.5">
            {title}
          </h3>
        </div>
      </div>
      <div className="flex-1 min-h-[180px] flex flex-col items-center justify-center gap-3">
        <div className="w-8 h-8 rounded-full border-2 border-dashed border-[var(--muted-foreground)]/30 flex items-center justify-center">
          <span className="text-lg text-[var(--muted-foreground)]/30">+</span>
        </div>
        <span className="text-xs text-[var(--muted-foreground)]/50 text-center max-w-[200px]">
          Waiting for data from the OLT.
        </span>
      </div>
    </motion.div>
  );
}
