"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { motion } from "framer-motion";
import { Terminal, X, Loader2, Send, WifiOff, Check, Save } from "lucide-react";

interface SSHTerminalProps {
  host: string;
  port: number;
  username: string;
  password: string;
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
}

interface CommandEntry {
  id: number;
  command: string;
  output: string;
}

export function SSHTerminal({ host, port, username, password, open, onClose, onSaved }: SSHTerminalProps) {
  const [connected, setConnected] = useState(false);
  const [output, setOutput] = useState("");
  const [sending, setSending] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState("");
  const [command, setCommand] = useState("");
  const [loginSuccess, setLoginSuccess] = useState(false);
  const [saving, setSaving] = useState(false);
  const [capturedUsername, setCapturedUsername] = useState(username);
  const [capturedPassword, setCapturedPassword] = useState(password);
  const [commandHistory, setCommandHistory] = useState<CommandEntry[]>([]);
  const wsRef = useRef<WebSocket | null>(null);
  const outputRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const outputBufferRef = useRef("");
  const currentOutputRef = useRef("");

  useEffect(() => {
    if (outputRef.current) {
      outputRef.current.scrollTop = outputRef.current.scrollHeight;
    }
  }, [output, commandHistory]);

  const disconnect = useCallback(() => {
    if (wsRef.current) {
      wsRef.current.onclose = null;
      wsRef.current.onerror = null;
      wsRef.current.onmessage = null;
      wsRef.current.onopen = null;
      if (wsRef.current.readyState === WebSocket.OPEN || wsRef.current.readyState === WebSocket.CONNECTING) {
        wsRef.current.close();
      }
      wsRef.current = null;
    }
    setConnected(false);
  }, []);

  const connect = useCallback(() => {
    setConnecting(true);
    setError("");
    setOutput("");
    setCommandHistory([]);
    outputBufferRef.current = "";
    currentOutputRef.current = "";

    const token = typeof window !== "undefined" ? localStorage.getItem("auth_token") : null;
    const wsUrl = `ws://localhost:8001/ws/ssh-test?host=${encodeURIComponent(host)}&port=${port}${token ? `&token=${encodeURIComponent(token)}` : ""}`;

    try {
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        setConnecting(false);
        setConnected(true);
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.type === "output" && msg.data) {
            const data = msg.data;
            setOutput((prev) => prev + data);
            outputBufferRef.current += data;
            currentOutputRef.current += data;
            detectPrompt(data);
          } else if (msg.type === "connected" && msg.message) {
            setOutput((prev) => prev + msg.message + "\n");
            outputBufferRef.current += msg.message + "\n";
          } else if (msg.type === "error" && msg.message) {
            setError(msg.message);
            setOutput((prev) => prev + `\n[Error] ${msg.message}\n`);
          }
        } catch {
          setOutput((prev) => prev + event.data);
          outputBufferRef.current += event.data;
          currentOutputRef.current += event.data;
        }
      };

      ws.onerror = () => {
        setError("Connection failed");
        setConnecting(false);
      };

      ws.onclose = () => {
        setConnected(false);
        setConnecting(false);
      };
    } catch {
      setError("Failed to create WebSocket connection");
      setConnecting(false);
    }
  }, [host, port]);

  function detectPrompt(_data: string) {
    if (loginSuccess) return;

    const buffer = outputBufferRef.current;
    const lines = buffer.split("\n");
    const lastLine = (lines[lines.length - 1] || "").trimEnd();

    const promptChars = ["#", ">", "$", "]", ")"];

    for (const ch of promptChars) {
      if (lastLine.endsWith(ch)) {
        setLoginSuccess(true);
        if (command) {
          setCapturedUsername(command);
        }
        break;
      }
    }

    const lower = buffer.toLowerCase();
    if (lower.includes("incorrect") || lower.includes("invalid") || lower.includes("failed")) {
      setError("Login failed — wrong credentials");
    }
  }

  useEffect(() => {
    if (open) {
      setOutput("");
      setCommandHistory([]);
      setError("");
      setConnected(false);
      setCommand("");
      setLoginSuccess(false);
      setCapturedUsername(username);
      setCapturedPassword(password);
      outputBufferRef.current = "";
      currentOutputRef.current = "";
      connect();
    } else {
      disconnect();
    }
    return () => disconnect();
  }, [open, connect, disconnect, username, password]);

  useEffect(() => {
    if (connected) {
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [connected]);

  function sendCommand(cmd: string) {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
    setSending(true);

    const entry: CommandEntry = { id: Date.now(), command: cmd, output: "" };
    setCommandHistory((prev) => [...prev, entry]);
    currentOutputRef.current = "";

    const fullCmd = cmd + "\r\n";
    wsRef.current.send(new TextEncoder().encode(fullCmd));
    setOutput((prev) => prev + `> ${cmd}\n`);
    setCommand("");

    setTimeout(() => {
      if (currentOutputRef.current) {
        setCommandHistory((prev) =>
          prev.map((e) =>
            e.id === entry.id ? { ...e, output: currentOutputRef.current } : e
          )
        );
      }
      setSending(false);
      inputRef.current?.focus();
    }, 500);
  }

  async function handleSaveOLT() {
    setSaving(true);
    setError("");
    try {
      const token = typeof window !== "undefined" ? localStorage.getItem("auth_token") : null;

      const res = await fetch("http://localhost:8001/olt", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          host: host,
          port: port,
          username: capturedUsername || username,
          password: capturedPassword || password,
          connection_type: "ssh",
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || "Failed to save OLT");
      }

      const oltData = await res.json();
      const oltId = oltData.id;

      if (commandHistory.length > 0 && token) {
        const sessionId = crypto.randomUUID();

        await fetch(`http://localhost:8001/cli/session/start?olt_id=${oltId}`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
        });

        for (const entry of commandHistory) {
          if (entry.command && entry.output) {
            await fetch(
              `http://localhost:8001/cli/session/execute?session_id=${sessionId}&command=${encodeURIComponent(entry.command)}`,
              {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                  Authorization: `Bearer ${token}`,
                },
              }
            );
          }
        }
      }

      disconnect();
      onSaved();
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to save OLT");
    } finally {
      setSaving(false);
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter" && command.trim()) {
      sendCommand(command.trim());
    }
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
        onClick={onClose}
      />
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 20 }}
        transition={{ duration: 0.2, ease: "easeOut" }}
        className="relative w-full max-w-2xl mx-4 rounded-xl border border-[var(--border)] bg-[var(--card)] shadow-2xl overflow-hidden flex flex-col max-h-[80vh]"
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--border)]">
          <div className="flex items-center gap-2">
            <Terminal size={14} className="text-[var(--primary)]" />
            <span className="text-xs font-semibold text-[var(--foreground)]">SSH Terminal - {host}</span>
            {connecting && <Loader2 size={12} className="animate-spin text-yellow-400" />}
            {connected && !loginSuccess && <span className="text-[10px] text-yellow-400">Connected — Login required</span>}
            {loginSuccess && <span className="text-[10px] text-emerald-400 flex items-center gap-1"><Check size={10} /> Logged in</span>}
            {!connected && !connecting && error && <span className="text-[10px] text-red-400 flex items-center gap-1"><WifiOff size={10} /> Disconnected</span>}
          </div>
          <button
            onClick={onClose}
            className="flex h-6 w-6 items-center justify-center rounded-md text-[var(--muted-foreground)] hover:bg-[var(--muted)] hover:text-[var(--foreground)] transition-colors"
          >
            <X size={14} />
          </button>
        </div>

        <div ref={outputRef} className="flex-1 overflow-y-auto p-4 font-mono text-sm whitespace-pre-wrap leading-relaxed text-gray-300 bg-black/30 min-h-[200px] max-h-[400px]">
          {connecting && (
            <div className="flex items-center gap-2 text-[var(--muted-foreground)] py-8 justify-center">
              <Loader2 size={14} className="animate-spin" />
              Connecting to {host}:{port}...
            </div>
          )}
          {!connecting && !connected && !error && (
            <div className="text-[var(--muted-foreground)] text-center py-8">
              Press Enter to connect...
            </div>
          )}
          {error && !connected && (
            <div className="text-red-400 text-center py-8">
              {error}
            </div>
          )}
          {commandHistory.map((entry) => (
            <div key={entry.id} className="space-y-1">
              <div className="text-[var(--primary)]">{`> ${entry.command}`}</div>
              {entry.output && <div className="text-gray-300">{entry.output}</div>}
            </div>
          ))}
          {output}
        </div>

        <div className="border-t border-[var(--border)] p-3 space-y-2">
          {!loginSuccess && connected && (
            <div className="text-[10px] text-amber-400 bg-amber-500/10 px-3 py-1.5 rounded-lg">
              Enter credentials. For enable mode, type <span className="font-mono">enable</span> after login.
            </div>
          )}
          <div className="flex items-center gap-2 bg-black/50 rounded-lg border border-[var(--border)] px-3">
            <span className="text-[var(--primary)] font-mono text-sm shrink-0"># </span>
            <input
              ref={inputRef}
              type="text"
              value={command}
              onChange={(e) => setCommand(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={
                !connected ? "Press Enter to connect..." :
                loginSuccess ? "Type a command..." :
                "Enter credentials..."
              }
              disabled={!connected || sending}
              className="flex-1 bg-transparent text-sm font-mono text-gray-200 placeholder-gray-600 focus:outline-none py-2.5"
            />
            <button
              onClick={() => sendCommand(command.trim())}
              disabled={!command.trim() || sending || !connected}
              className="flex h-7 w-7 items-center justify-center rounded-md text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--muted)] transition-colors disabled:opacity-30"
            >
              <Send size={14} />
            </button>
          </div>
          {loginSuccess && (
            <div className="flex items-center gap-2 text-[10px] text-emerald-400 bg-emerald-500/10 px-3 py-1.5 rounded-lg">
              <Check size={12} />
              Login successful — {capturedUsername ? `username: "${capturedUsername}"` : "no username"}{capturedPassword ? `, password: "${capturedPassword}"` : ""}
              {commandHistory.length > 0 && ` — ${commandHistory.length} command(s) captured`}
            </div>
          )}
          {error && connected && (
            <div className="text-[10px] text-red-400 bg-red-500/10 px-3 py-1.5 rounded-lg">{error}</div>
          )}
          <div className="flex items-center gap-2">
            {loginSuccess && (
              <button
                onClick={handleSaveOLT}
                disabled={saving}
                className="flex-1 px-3 py-2 rounded-lg bg-[var(--primary)] text-white text-xs font-medium hover:opacity-90 transition-all disabled:opacity-40 flex items-center justify-center gap-1.5"
              >
                {saving ? <Loader2 size={12} className="animate-spin" /> : <Save size={12} />}
                {saving ? "Saving..." : "Save OLT & Commands"}
              </button>
            )}
            {!loginSuccess && (
              <button
                onClick={onClose}
                className="flex-1 px-3 py-2 rounded-lg border border-emerald-500/30 text-emerald-400 text-xs font-medium hover:bg-emerald-500/5 transition-all"
              >
                Cancel
              </button>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
}
