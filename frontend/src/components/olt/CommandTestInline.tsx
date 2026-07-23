"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Terminal, Loader2, CheckCircle2, XCircle } from "lucide-react";
import { testCommand } from "@/services/olt";

interface CommandTestInlineProps {
  host: string;
  port: number;
  connectionType: string;
  commandType?: string;
  commandSequence: { cmd: string; desc?: string }[] | null;
  onStart?: () => void;
  onResult?: (result: { success: boolean; message: string; output?: string | null; vendor?: string | null; model?: string | null }) => void;
}

interface Step {
  label: string;
  status: "pending" | "running" | "done" | "error";
  detail?: string;
}

export function CommandTestInline({
  host,
  port,
  connectionType,
  commandType,
  commandSequence,
  onStart,
  onResult,
}: CommandTestInlineProps) {
  const [steps, setSteps] = useState<Step[]>([]);
  const [finished, setFinished] = useState<"success" | "error" | null>(null);

  useEffect(() => {
    const abortController = new AbortController();
    let cancelled = false;

    const cmds = commandSequence && commandSequence.length > 0
      ? commandSequence
      : [{ cmd: "display version", desc: "" }];

    const stepsWithCmd = cmds.filter(c => c.cmd && c.cmd.trim());
    const username = stepsWithCmd[0]?.cmd || "root";
    const password = stepsWithCmd[1]?.cmd || "";
    const testLabel = connectionType === "telnet"
      ? `telnet ${host} ${port}`
      : `ssh -p ${port} ${username}@${host}`;

    const runTest = async () => {
      const s: Step[] = [
        { label: testLabel, status: "pending" },
      ];
      setSteps(s);
      setFinished(null);
      onStart?.();

      await delay(200);
      if (cancelled) return;
      s[0].status = "running";
      setSteps([...s]);

      try {
        const cmds = commandSequence && commandSequence.length > 0
          ? commandSequence
          : [{ cmd: "display version", desc: "" }];

        const stepsWithCmd = cmds.filter(c => c.cmd && c.cmd.trim());
        const username = stepsWithCmd[0]?.cmd || "";
        const password = stepsWithCmd[1]?.cmd || "";

        const result = await testCommand({
          host,
          port,
          connection_type: connectionType,
          command_type: commandType || "login",
          username,
          password,
          command_sequence: cmds,
        });

        if (cancelled) return;

        s[0].status = result.success ? "done" : "error";
        if (result.output) {
          s[0].detail = result.output;
        }
        if (!result.success) {
          s[0].detail = result.message;
        }

        setSteps([...s]);
        setFinished(result.success ? "success" : "error");
        onResult?.({ success: result.success, message: result.message, output: result.output, vendor: (result as any).vendor, model: (result as any).model });
      } catch (err: unknown) {
        if (cancelled) return;
        s[0].status = "error";
        s[0].detail = err instanceof Error ? err.message : "Connection failed";
        setSteps([...s]);
        setFinished("error");
        onResult?.({ success: false, message: err instanceof Error ? err.message : "Connection failed" });
      }
    };

    runTest();

    return () => {
      cancelled = true;
      abortController.abort();
    };
  }, [host, port, connectionType, commandType, commandSequence]);

  return (
    <div className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-3 space-y-2">
      <div className="flex items-center gap-2 text-[10px] font-medium text-[var(--foreground)]">
        <Terminal size={11} />
        {connectionType.toUpperCase()} Test
      </div>

      <div className="font-mono text-[10px] space-y-1.5">
        {steps.map((step, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, x: -5 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: i * 0.1 }}
            className="space-y-0.5"
          >
            <div className="flex items-center gap-1.5">
              {step.status === "pending" && <span className="w-1.5 h-1.5 rounded-full bg-[var(--muted-foreground)]/30" />}
              {step.status === "running" && <Loader2 size={9} className="animate-spin text-blue-400" />}
              {step.status === "done" && <CheckCircle2 size={9} className="text-emerald-400" />}
              {step.status === "error" && <XCircle size={9} className="text-red-400" />}
              <span className={
                step.status === "error" ? "text-red-400" :
                step.status === "done" ? "text-emerald-400" :
                step.status === "running" ? "text-blue-400" :
                "text-[var(--muted-foreground)]/60"
              }>
                {step.label}
              </span>
            </div>
            {step.detail && (
              <pre className="ml-3.5 text-[9px] text-[var(--muted-foreground)] whitespace-pre-wrap max-h-32 overflow-auto border-l border-[var(--border)] pl-2">
                {step.detail}
              </pre>
            )}
          </motion.div>
        ))}

        {finished && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className={`pt-1.5 text-[10px] font-medium ${
              finished === "success" ? "text-emerald-400" : "text-red-400"
            }`}
          >
            {finished === "success"
              ? "✓ Test successful — you can now save this OLT"
              : "✗ Test failed — check credentials and try again"}
          </motion.div>
        )}
      </div>
    </div>
  );
}

function delay(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}
