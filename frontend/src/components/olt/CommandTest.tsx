"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Play, Loader2, X } from "lucide-react";
import { testCommand, type CommandTestResult } from "@/services/olt-admin";

interface CommandTestProps {
  commandId: number;
  oltId: number | null;
  onResult?: (result: CommandTestResult | null) => void;
}

export function CommandTest({ commandId, oltId, onResult }: CommandTestProps) {
  const [testing, setTesting] = useState(false);
  const [result, setResult] = useState<CommandTestResult | null>(null);
  const [error, setError] = useState("");

  async function handleTest() {
    if (!oltId) return;
    setTesting(true);
    setError("");
    setResult(null);
    try {
      const res = await testCommand(commandId, oltId);
      setResult(res);
      onResult?.(res);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Test failed");
    } finally {
      setTesting(false);
    }
  }

  return (
    <div className="mt-2">
      <button
        onClick={handleTest}
        disabled={testing || !oltId}
        className="flex items-center gap-1 px-2 py-1 rounded-lg border border-emerald-500/30 text-[10px] text-emerald-400 font-medium hover:bg-emerald-500/10 disabled:opacity-40 transition-all"
      >
        {testing ? <Loader2 size={12} className="animate-spin" /> : <Play size={12} />}
        {testing ? "Testing..." : "Test"}
      </button>

      {error && (
        <div className="mt-2 rounded-lg border border-red-500/30 bg-red-500/10 p-2 text-[10px] text-red-400">
          {error}
        </div>
      )}

      {result && (
        <motion.div
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-2 rounded-lg border border-[var(--border)] bg-[var(--background)] p-3"
        >
          <div className="flex items-center justify-between mb-2">
            <span className={`text-[9px] font-medium px-1.5 py-0.5 rounded ${result.success ? "text-emerald-400 bg-emerald-500/10" : "text-red-400 bg-red-500/10"}`}>
              {result.success ? "Success" : "Failed"}
            </span>
            <button onClick={() => { setResult(null); onResult?.(null); }} className="text-[var(--muted-foreground)] hover:text-[var(--foreground)]">
              <X size={12} />
            </button>
          </div>
          <div className="text-[10px] text-[var(--muted-foreground)]/70 mb-1">
            Command: <span className="font-mono text-[var(--foreground)]">{result.command_used}</span>
          </div>
          {result.raw_output && (
            <pre className="mt-2 max-h-40 overflow-auto rounded bg-[var(--muted)]/30 p-2 text-[10px] text-[var(--muted-foreground)] whitespace-pre-wrap font-mono">
              {result.raw_output}
            </pre>
          )}
        </motion.div>
      )}
    </div>
  );
}
