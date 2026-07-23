"use client";

import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Play, Loader2, X, Terminal, ChevronDown, Network, ChevronRight } from "lucide-react";
import { fetchAllCommands, type CommandData, type CommandStep } from "@/services/olt-admin";
import { testCommand } from "@/services/olt";
import type { OLTRecord } from "@/types";

interface CommandRunnerProps {
  olt: OLTRecord;
  oltOnline: boolean;
}

export function CommandRunner({ olt, oltOnline }: CommandRunnerProps) {
  const [commands, setCommands] = useState<CommandData[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<{ success: boolean; message: string; output?: string | null } | null>(null);
  const [error, setError] = useState("");
  const [loadingCommands, setLoadingCommands] = useState(false);
  const [showSequence, setShowSequence] = useState(false);

  const loadCommands = useCallback(async () => {
    setLoadingCommands(true);
    try {
      const data = await fetchAllCommands();
      const oltCommands = data.filter(c => c.olt_id === olt.id);
      setCommands(oltCommands);
      if (oltCommands.length > 0 && !selected) {
        setSelected(oltCommands[0].id);
      }
    } catch {
      setCommands([]);
    } finally {
      setLoadingCommands(false);
    }
  }, [olt.id, selected]);

  useEffect(() => { loadCommands(); }, [loadCommands]);

  async function handleRun() {
    if (!selected) return;
    setRunning(true);
    setError("");
    setResult(null);
    try {
      const selectedCmd = commands.find(c => c.id === selected);
      const sequence = selectedCmd?.command_sequence ?? undefined;
      const res = await testCommand({
        host: olt.host,
        port: olt.port,
        connection_type: olt.connection_type,
        command_type: selectedCmd?.command_type || "login",
        command_sequence: sequence,
      });
      setResult({ success: res.success, message: res.message || "Command executed", output: res.output });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Command failed");
    } finally {
      setRunning(false);
    }
  }

  const selectedCmd = commands.find(c => c.id === selected);
  const sequence = (() => {
    if (!selectedCmd?.command_sequence) return null;
    if (Array.isArray(selectedCmd.command_sequence) && selectedCmd.command_sequence.length > 0) {
      return selectedCmd.command_sequence;
    }
    return null;
  })();

  return (
    <div className="mt-2 rounded-xl border border-[var(--border)]/50 bg-[var(--muted)]/20 p-3 space-y-2">
      <div className="flex items-center gap-1.5 text-[10px] font-medium text-[var(--foreground)]">
        <Terminal size={11} /> Commands — {olt.name || olt.host}
      </div>

      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <select
            value={selected || ""}
            onChange={(e) => { setSelected(parseInt(e.target.value) || null); setResult(null); setError(""); setShowSequence(false); }}
            disabled={!oltOnline || loadingCommands || commands.length === 0}
            className="w-full px-2.5 py-1.5 pr-7 rounded-lg border border-[var(--border)] bg-[var(--background)] text-[11px] text-[var(--foreground)] focus:outline-none focus:ring-1 focus:ring-[var(--ring)] transition-all disabled:opacity-40 appearance-none"
          >
            {loadingCommands && <option>Loading...</option>}
            {!loadingCommands && commands.length === 0 && <option>No commands configured</option>}
            {commands.map((c) => (
              <option key={c.id} value={c.id}>
                {c.command_type.replace(/_/g, " ")}
              </option>
            ))}
          </select>
          <ChevronDown size={12} className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--muted-foreground)] pointer-events-none" />
        </div>
        <button
          onClick={handleRun}
          disabled={running || !oltOnline || !selected || commands.length === 0}
          className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--primary)] text-[11px] text-white font-medium hover:opacity-90 disabled:opacity-30 transition-all"
        >
          {running ? <Loader2 size={11} className="animate-spin" /> : <Play size={11} />}
          {running ? "Running..." : "Run"}
        </button>
      </div>

      {selectedCmd && (
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-[9px]">
            <span className={`px-1.5 py-0.5 rounded flex items-center gap-0.5 ${
              selectedCmd.connection_type === "telnet" ? "text-amber-400 bg-amber-500/10" : "text-blue-400 bg-blue-500/10"
            }`}>
              {selectedCmd.connection_type === "telnet" ? <Network size={8} /> : <Terminal size={8} />}
              {selectedCmd.connection_type.toUpperCase()}
            </span>
            {sequence && sequence.length > 1 && (
              <button
                onClick={() => setShowSequence(!showSequence)}
                className="flex items-center gap-0.5 px-1.5 py-0.5 rounded text-purple-400 bg-purple-500/10 hover:bg-purple-500/20 transition-all cursor-pointer"
              >
                <ChevronRight size={8} className={showSequence ? "rotate-90" : ""} />
                {sequence.length} steps
              </button>
            )}
            {!sequence && (
              <span className="font-mono text-[var(--muted-foreground)]/60">No command steps</span>
            )}
          </div>

          {selectedCmd.description && (
            <div className="text-[9px] text-[var(--muted-foreground)]/50">{selectedCmd.description}</div>
          )}

          <AnimatePresence>
            {showSequence && sequence && sequence.length > 0 && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden"
              >
                <div className="rounded-lg border border-[var(--border)] bg-[var(--background)] p-2 space-y-1">
                  <div className="text-[9px] font-medium text-[var(--muted-foreground)]/60 uppercase tracking-wider">Command Sequence</div>
                  {sequence.map((step: CommandStep, i: number) => (
                    <div key={i} className="flex items-start gap-2 text-[10px]">
                      <span className="text-[var(--muted-foreground)]/40 font-mono w-4 text-right shrink-0">{i + 1}.</span>
                      <div className="min-w-0">
                        <span className="font-mono text-[var(--foreground)]">{step.cmd}</span>
                        {step.desc && <span className="text-[var(--muted-foreground)]/50 ml-1">— {step.desc}</span>}
                      </div>
                    </div>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}

      {error && (
        <div className="text-[10px] text-red-400 rounded-lg border border-red-500/20 bg-red-500/5 px-2.5 py-1.5">
          {error}
        </div>
      )}

      <AnimatePresence>
        {result && result.success && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="rounded-lg border border-[var(--border)] bg-[var(--background)] p-2.5">
              <div className="flex items-center justify-between mb-1.5">
                <div className="flex items-center gap-1.5 text-[9px] text-emerald-400 font-medium">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                  {selectedCmd?.command_type.replace(/_/g, " ")} — {selectedCmd?.connection_type?.toUpperCase()}
                </div>
                <button onClick={() => setResult(null)} className="text-[var(--muted-foreground)] hover:text-[var(--foreground)]">
                  <X size={10} />
                </button>
              </div>
              {result.output && (
                <pre className="max-h-48 overflow-auto text-[10px] font-mono text-[var(--muted-foreground)] whitespace-pre-wrap">
                  {result.output}
                </pre>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
