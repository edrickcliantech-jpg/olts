"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Terminal, X, Loader2, ChevronDown, Send, Save } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/useAuth";

const API_BASE = "http://localhost:8001";

interface OLT {
  id: number;
  name: string;
  host: string;
}

interface CommandEntry {
  id: number;
  command: string;
  output: string;
  error?: string;
}

interface SessionSummary {
  session_id: string;
  olt_name: string | null;
  olt_host: string;
  created_at: string;
  command_count: number;
  first_command: string | null;
}

export function CLIButton() {
  const { user, permissions, fullAccess } = useAuth();
  const hasPermission = fullAccess || permissions.includes("manage_cli");

  const [isOpen, setIsOpen] = useState(false);
  const [olts, setOlts] = useState<OLT[]>([]);
  const [selectedOlt, setSelectedOlt] = useState<OLT | null>(null);
  const [showOltPicker, setShowOltPicker] = useState(false);
  const [command, setCommand] = useState("");
  const [sending, setSending] = useState(false);
  const [starting, setStarting] = useState(false);
  const [history, setHistory] = useState<CommandEntry[]>([]);
  const [initOutput, setInitOutput] = useState("");
  const [banner, setBanner] = useState("");
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [oltStatus, setOltStatus] = useState<Record<number, boolean>>({});
  const [savingSession, setSavingSession] = useState(false);
  const outputRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const pickerRef = useRef<HTMLDivElement>(null);
  const sessionGenRef = useRef(0);

  useEffect(() => {
    if (outputRef.current) {
      outputRef.current.scrollTop = outputRef.current.scrollHeight;
    }
  }, [history, initOutput, banner]);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [isOpen]);

  useEffect(() => {
    const token = localStorage.getItem("auth_token");
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (token) headers["Authorization"] = `Bearer ${token}`;
    fetch(`${API_BASE}/olt/list`, { headers })
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) {
          setOlts(data);
          setSelectedOlt(data[0]);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) setShowOltPicker(false);
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const resetSession = useCallback((message: string) => {
    setSessionId(null);
    setBanner("");
    setHistory([]);
    setInitOutput(message);
  }, []);

  const pingOlt = useCallback(async (oltId: number) => {
    const token = localStorage.getItem("auth_token");
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (token) headers["Authorization"] = `Bearer ${token}`;
    try {
      const res = await fetch(`${API_BASE}/olt/ping?olt_id=${oltId}`, { headers });
      const data = await res.json();
      const online = data.online === true;
      setOltStatus((prev) => {
        const wasOnline = prev[oltId];
        if (!online && wasOnline && sessionId && selectedOlt?.id === oltId) {
          setTimeout(() => resetSession("Connection lost. Press Enter to reconnect."), 0);
        }
        return { ...prev, [oltId]: online };
      });
    } catch {
      setOltStatus((prev) => {
        const wasOnline = prev[oltId];
        if (wasOnline && sessionId && selectedOlt?.id === oltId) {
          setTimeout(() => resetSession("Connection lost. Press Enter to reconnect."), 0);
        }
        return { ...prev, [oltId]: false };
      });
    }
  }, [sessionId, selectedOlt, resetSession]);

  const startSession = useCallback(async (oltId: number) => {
    const gen = ++sessionGenRef.current;
    setStarting(true);
    setInitOutput("");
    setBanner("");
    setSessionId(null);
    setHistory([]);

    try {
      const token = localStorage.getItem("auth_token");
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (token) headers["Authorization"] = `Bearer ${token}`;

      const res = await fetch(`${API_BASE}/cli/session/start?olt_id=${oltId}`, { method: "POST", headers });
      if (gen !== sessionGenRef.current) return;

      let data;
      try {
        data = await res.json();
      } catch {
        const text = await res.text();
        setInitOutput(`Server error (${res.status}): ${text.slice(0, 200)}`);
        return;
      }

      if (gen !== sessionGenRef.current) return;

      if (data.session_id) {
        setSessionId(data.session_id);
        setBanner(data.banner || "");
        if (data.init_output) setInitOutput(data.init_output);
        setOltStatus((prev) => ({ ...prev, [oltId]: true }));
      } else {
        setInitOutput(data.detail?.detail || data.detail || data.error || "Failed to start CLI session");
        setOltStatus((prev) => ({ ...prev, [oltId]: false }));
      }
    } catch (err) {
      if (gen !== sessionGenRef.current) return;
      setOltStatus((prev) => ({ ...prev, [oltId]: false }));
      const isOffline = selectedOlt && oltStatus[selectedOlt.id] === false;
      if (err instanceof TypeError) {
        setInitOutput("Server unreachable");
      } else if (isOffline) {
        setInitOutput("Device offline");
      } else {
        setInitOutput("Connection failed");
      }
    } finally {
      if (gen !== sessionGenRef.current) return;
      setStarting(false);
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [selectedOlt, oltStatus]);

  useEffect(() => {
    if (!isOpen) {
      setSessionId(null);
      setInitOutput("");
      setBanner("");
      setHistory([]);
      setOltStatus({});
      return;
    }
    if (!selectedOlt) return;
    olts.forEach((o) => pingOlt(o.id));
    const interval = setInterval(() => olts.forEach((o) => pingOlt(o.id)), 5000);
    return () => clearInterval(interval);
  }, [isOpen, selectedOlt, olts, pingOlt]);

  const sendCommand = useCallback(async () => {
    const rawCmd = command.trim();
    if (!rawCmd || !sessionId || sending) return;

    setSending(true);
    setCommand("");
    setHistoryIndex(-1);

    const entry: CommandEntry = { id: Date.now(), command: rawCmd, output: "" };
    setHistory((prev) => [...prev, entry]);

    const isConnError = (text: string) =>
      /disconnect|timeout|connection|unreachable|failed to connect|socket|eof/i.test(text);

    try {
      const token = localStorage.getItem("auth_token");
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (token) headers["Authorization"] = `Bearer ${token}`;

      const res = await fetch(
        `${API_BASE}/cli/session/execute?session_id=${sessionId}&command=${encodeURIComponent(rawCmd)}`,
        { method: "POST", headers }
      );
      let data;
      try {
        data = await res.json();
      } catch {
        const text = await res.text();
        const snippet = text.trim().startsWith("<!") ? `Server error (${res.status})` : text.slice(0, 300);
        if (isConnError(snippet)) {
          resetSession(`Connection lost. Press Enter to reconnect.`);
          setSending(false);
          return;
        }
        setHistory((prev) =>
          prev.map((e) =>
            e.id === entry.id ? { ...e, error: snippet } : e
          )
        );
        setSending(false);
        setTimeout(() => inputRef.current?.focus(), 50);
        return;
      }

      if (data.output !== undefined) {
        setHistory((prev) =>
          prev.map((e) => (e.id === entry.id ? { ...e, output: data.output } : e))
        );
      } else {
        const errText = data.detail?.detail || data.detail || data.error || "Command failed";
        if (isConnError(errText)) {
          resetSession(`Connection lost. Press Enter to reconnect.`);
        } else {
          setHistory((prev) =>
            prev.map((e) =>
              e.id === entry.id ? { ...e, error: errText } : e
            )
          );
        }
      }
    } catch (err) {
      const errMsg = err instanceof TypeError ? "Server unreachable" : "Unknown error";
      if (isConnError(errMsg)) {
        resetSession(`Connection lost. Press Enter to reconnect.`);
      } else {
        setHistory((prev) =>
          prev.map((e) =>
            e.id === entry.id ? { ...e, error: `Connection failed: ${errMsg}` } : e
          )
        );
      }
    } finally {
      setSending(false);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [command, sessionId, sending, selectedOlt, startSession, resetSession]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && !sessionId && !starting && selectedOlt) {
      startSession(selectedOlt.id);
      return;
    }
    if (e.key === "Enter" && sessionId) {
      sendCommand();
      return;
    }
    if (!sessionId) return;
    if (e.key === "ArrowUp") {
      e.preventDefault();
      const cmds = history.map((h) => h.command);
      if (cmds.length === 0) return;
      const newIndex = historyIndex === -1 ? cmds.length - 1 : Math.max(0, historyIndex - 1);
      setHistoryIndex(newIndex);
      setCommand(cmds[newIndex]);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      const cmds = history.map((h) => h.command);
      if (cmds.length === 0 || historyIndex === -1) return;
      const newIndex = historyIndex + 1;
      if (newIndex >= cmds.length) {
        setHistoryIndex(-1);
        setCommand("");
      } else {
        setHistoryIndex(newIndex);
        setCommand(cmds[newIndex]);
      }
    }
  };

  const handleOltChange = (olt: OLT) => {
    setSelectedOlt(olt);
    setShowOltPicker(false);
    setInitOutput("");
    setBanner("");
    setHistory([]);
    setSessionId(null);
    pingOlt(olt.id);
  };

  const saveSession = async () => {
    if (!sessionId || savingSession || history.length === 0) return;
    setSavingSession(true);
    try {
      const token = localStorage.getItem("auth_token");
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (token) headers["Authorization"] = `Bearer ${token}`;

      if (banner) {
        await fetch(
          `${API_BASE}/cli/session/log?session_id=${sessionId}&command=${encodeURIComponent("__cli_banner__")}&output=${encodeURIComponent(banner)}`,
          { method: "POST", headers }
        );
      }

      if (initOutput) {
        await fetch(
          `${API_BASE}/cli/session/log?session_id=${sessionId}&command=${encodeURIComponent("__cli_init__")}&output=${encodeURIComponent(initOutput)}`,
          { method: "POST", headers }
        );
      }

      for (const entry of history) {
        if (entry.command && (entry.output || entry.error)) {
          await fetch(
            `${API_BASE}/cli/session/log?session_id=${sessionId}&command=${encodeURIComponent(entry.command)}&output=${encodeURIComponent(entry.output || entry.error || "")}`,
            { method: "POST", headers }
          );
        }
      }
    } catch {
      // silently fail
    } finally {
      setSavingSession(false);
    }
  };

  if (!hasPermission) return null;

  return (
    <>
      <motion.button
        whileHover={{ scale: 1.1 }}
        whileTap={{ scale: 0.9 }}
        onClick={() => setIsOpen((p) => !p)}
        className="fixed bottom-6 right-6 z-40 flex h-12 w-12 items-center justify-center rounded-full bg-[var(--primary)] text-white shadow-lg shadow-[var(--primary)]/30 hover:bg-[var(--primary-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] focus-visible:ring-offset-2"
        aria-label="Open CLI"
      >
        <motion.div
          className="absolute inset-0 rounded-full border-2 border-[var(--primary)]"
          animate={{ scale: [1, 1.2, 1], opacity: [0.5, 0, 0.5] }}
          transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
        />
        <motion.div
          className="absolute inset-0 rounded-full border border-[var(--primary)]"
          animate={{ scale: [1, 1.4, 1], opacity: [0.3, 0, 0.3] }}
          transition={{ duration: 2.5, repeat: Infinity, ease: "easeInOut", delay: 0.3 }}
        />
        <Terminal size={20} className="relative z-10" />
      </motion.button>

      <AnimatePresence>
        {isOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[60] bg-black/20 backdrop-blur-sm"
              onClick={() => setIsOpen(false)}
              aria-hidden="true"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              className="fixed inset-4 md:inset-[10%] z-[70] rounded-xl border border-[var(--border)] bg-black shadow-2xl overflow-hidden flex flex-col"
              role="dialog"
              aria-label="OLT CLI"
            >
              <div className="flex items-center justify-between px-4 py-2.5 border-b border-[var(--border)]">
                <div className="flex items-center gap-2">
                  <Terminal size={14} className="text-[var(--primary)]" />
                  <span className="text-xs font-semibold text-[var(--muted-foreground)]">OLT CLI</span>
                  {olts.length > 1 || selectedOlt ? (
                    <div ref={pickerRef} className="relative">
                      <button
                        onClick={() => setShowOltPicker((p) => !p)}
                        className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-[var(--primary)]/80 border border-[var(--primary)]/20 rounded px-1.5 py-0.5 hover:bg-[var(--primary)]/10 transition-colors"
                      >
                        <span className={`inline-block w-1.5 h-1.5 rounded-full shrink-0 ${starting ? "bg-yellow-400" : oltStatus[selectedOlt?.id ?? -1] ? "bg-emerald-400" : oltStatus[selectedOlt?.id ?? -1] === false ? "bg-red-400" : "bg-gray-500"}`} />
                        {selectedOlt ? selectedOlt.name || selectedOlt.host : "Select OLT"}
                        <ChevronDown size={10} />
                      </button>
                      {showOltPicker && (
                        <div className="absolute top-full left-0 mt-1 w-52 rounded-lg border border-[var(--border)] bg-black/95 shadow-xl z-50 overflow-hidden">
                          {olts.map((o) => {
                            const online = oltStatus[o.id];
                            return (
                              <button
                                key={o.id}
                                onClick={() => handleOltChange(o)}
                                className={cn(
                                  "flex w-full items-center gap-2 px-3 py-2 text-xs text-left transition-colors",
                                  selectedOlt?.id === o.id
                                    ? "text-[var(--primary)] bg-[var(--primary)]/10"
                                    : "text-[var(--muted-foreground)] hover:bg-[var(--muted)]"
                                )}
                              >
                                <span className={`inline-block w-1.5 h-1.5 rounded-full shrink-0 ${starting && selectedOlt?.id === o.id ? "bg-yellow-400" : online ? "bg-emerald-400" : online === false ? "bg-red-400" : "bg-gray-500"}`} />
                                <span className="truncate flex-1">{o.name || o.host}</span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  ) : null}
                  {sessionId ? (
                    <>
                      <button
                        onClick={saveSession}
                        disabled={savingSession || history.length === 0}
                        className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-emerald-400/80 border border-emerald-400/20 rounded px-1.5 py-0.5 hover:bg-emerald-400/10 transition-colors disabled:opacity-30"
                        title="Save session"
                      >
                        {savingSession ? <Loader2 size={10} className="animate-spin" /> : <Save size={10} />}
                        Save
                      </button>
                      <button
                        onClick={() => resetSession("Disconnected. Press Enter to reconnect.")}
                        className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-red-400/80 border border-red-400/20 rounded px-1.5 py-0.5 hover:bg-red-400/10 transition-colors"
                        title="Disconnect session"
                      >
                        Disconnect
                      </button>
                    </>
                  ) : selectedOlt && !starting ? (
                    <button
                      onClick={() => startSession(selectedOlt.id)}
                      className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-[var(--primary)]/80 border border-[var(--primary)]/20 rounded px-1.5 py-0.5 hover:bg-[var(--primary)]/10 transition-colors"
                      title="Connect to OLT"
                    >
                      Reconnect
                    </button>
                  ) : null}
                  {starting && (
                    <span className="text-[10px] text-yellow-400/60">Connecting...</span>
                  )}
                  {!starting && selectedOlt && oltStatus[selectedOlt.id] !== undefined && (
                    <span className={`text-[10px] ${oltStatus[selectedOlt.id] ? "text-[var(--primary)]/60" : "text-red-400/60"}`}>
                      {oltStatus[selectedOlt.id] ? "Connected" : "Disconnected"}
                    </span>
                  )}
                </div>
                <button
                  onClick={() => setIsOpen(false)}
                  className="flex h-6 w-6 items-center justify-center rounded-md text-[var(--muted-foreground)] hover:bg-[var(--muted)] hover:text-[var(--foreground)] transition-colors"
                >
                  <X size={14} />
                </button>
              </div>

              <div ref={outputRef} className="flex-1 overflow-y-auto p-4 font-mono text-sm space-y-3">
                {starting && (
                  <div className="flex items-center gap-2 text-[var(--muted-foreground)] py-8 justify-center">
                    <Loader2 size={14} className="animate-spin" />
                    Connecting to OLT...
                  </div>
                )}
                {!starting && sessionId && (
                  <div className="text-[var(--primary)] text-xs border-b border-[var(--border)] pb-2 mb-2">
                    [Connected to {selectedOlt?.name || selectedOlt?.host || "OLT"}]
                  </div>
                )}
                {!starting && sessionId && history.some((e) => e.error) && (
                  <div className="text-[var(--primary)]/70 text-xs border border-[var(--primary)]/20 rounded px-3 py-2 mb-2 flex items-center gap-2">
                    <span>Session may be disconnected.</span>
                    <button
                      onClick={() => selectedOlt && startSession(selectedOlt.id)}
                      className="underline hover:opacity-80 transition-opacity"
                    >
                      Reconnect
                    </button>
                  </div>
                )}
                {!starting && banner && (
                  <div className="text-gray-500 whitespace-pre-wrap leading-relaxed text-xs mb-3 opacity-60 border-b border-[var(--border)] pb-3">
                    {banner}
                  </div>
                )}
                {!starting && initOutput && (
                  <div className="text-gray-400 whitespace-pre-wrap leading-relaxed text-xs mb-3 pb-2">
                    {initOutput}
                  </div>
                )}
                {!starting && !sessionId && (
                  <div className="text-[var(--muted-foreground)] text-center py-8 text-sm flex flex-col items-center gap-2">
                    <span>Press <kbd className="px-2 py-0.5 rounded border border-[var(--border)] bg-black/50 text-xs">Enter</kbd> to connect to <span className="text-[var(--primary)]">{selectedOlt?.name || selectedOlt?.host || "OLT"}</span></span>
                    <span className="text-[10px] opacity-50">Type <kbd className="px-1.5 py-0.5 rounded border border-[var(--border)] bg-black/50 text-[10px]">quit</kbd> to disconnect</span>
                  </div>
                )}
                {history.map((entry) => (
                  <div key={entry.id} className="space-y-1">
                    <div className="text-[var(--primary)]">
                      {entry.command}
                    </div>
                    {entry.error ? (
                      <div className="text-red-400 whitespace-pre-wrap">{entry.error}</div>
                    ) : entry.output ? (
                      <div className="text-gray-300 whitespace-pre-wrap leading-relaxed">{entry.output}</div>
                    ) : (
                      <div className="flex items-center gap-2 text-gray-500">
                        <Loader2 size={12} className="animate-spin" />
                        Running...
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <div className="border-t border-[var(--border)] p-3">
                <div className="flex items-center gap-2 bg-black/50 rounded-lg border border-[var(--border)] px-3">
                  <span className="text-[var(--primary)] font-mono text-sm shrink-0"># </span>
                  <input
                    ref={inputRef}
                    type="text"
                    value={command}
                    onChange={(e) => setCommand(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder={sessionId ? "Type a command..." : "Press Enter to connect..."}
                    disabled={starting || (!!sessionId && sending)}
                    className="flex-1 bg-transparent text-sm font-mono text-gray-200 placeholder-gray-600 focus:outline-none py-2.5"
                  />
                  <button
                    onClick={sendCommand}
                    disabled={!command.trim() || sending || !sessionId}
                    className="flex h-7 w-7 items-center justify-center rounded-md text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--muted)] transition-colors disabled:opacity-30"
                  >
                    <Send size={14} />
                  </button>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
