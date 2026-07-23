"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { motion } from "framer-motion";
import { Terminal, X, Loader2, WifiOff, Check, Save } from "lucide-react";

interface TelnetTerminalProps {
  host: string;
  port: number;
  open: boolean;
  onClose: () => void;
  onSaved?: (details?: { username: string; password: string }) => void;
  onDetected?: (username: string, password: string) => void;
}

interface CommandEntry {
  id: number;
  command: string;
  output: string;
}

export function TelnetTerminal({ host, port, open, onClose, onSaved, onDetected }: TelnetTerminalProps) {
  const [connected, setConnected] = useState(false);
  const [output, setOutput] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [command, setCommand] = useState("");
  const [loginSuccess, setLoginSuccess] = useState(false);
  const [capturedUsername, setCapturedUsername] = useState("");
  const [capturedPassword, setCapturedPassword] = useState("");
  const [awaitingUsername, setAwaitingUsername] = useState(false);
  const [waitingForPassword, setWaitingForPassword] = useState(false);
  const [commandHistory, setCommandHistory] = useState<CommandEntry[]>([]);
  const [autoSaved, setAutoSaved] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);
  const outputRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const bufferRef = useRef("");
  const currentCmdOutputRef = useRef("");
  const lastSentRef = useRef("");
  const loginHandledRef = useRef(false);
  const bannerRef = useRef("");
  const capturedUsernameRef = useRef("");
  const capturedPasswordRef = useRef("");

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
    setOutput(`\r\nTelnet ${host} ${port}\r\n\r\nConnecting to ${host}...\r\n`);
    setError("");
    setCommandHistory([]);
    bufferRef.current = "";
    currentCmdOutputRef.current = "";

    const token = typeof window !== "undefined" ? localStorage.getItem("auth_token") : null;
    const wsUrl = `ws://localhost:8001/ws/telnet?host=${encodeURIComponent(host)}&port=${port}${token ? `&token=${encodeURIComponent(token)}` : ""}`;

    try {
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {};

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.type === "output" && msg.data) {
            const data = msg.data;
            setOutput((prev) => prev + data);
            bufferRef.current += data;
            currentCmdOutputRef.current += data;
            detectLogin(data);
          } else if (msg.type === "connected" && msg.message) {
            setOutput((prev) => prev + msg.message + "\r\n");
            bufferRef.current += msg.message + "\r\n";
            setConnected(true);
          } else if (msg.type === "error" && msg.message) {
            setError(msg.message);
            setOutput((prev) => prev + `\r\n[Error] ${msg.message}\r\n`);
            setConnected(false);
          }
        } catch {
          if (event.data instanceof Blob) {
            event.data.text().then((text) => {
              setOutput((prev) => prev + text);
              bufferRef.current += text;
              currentCmdOutputRef.current += text;
              detectLogin(text);
            });
          } else {
            const text = String(event.data);
            setOutput((prev) => prev + text);
            bufferRef.current += text;
            currentCmdOutputRef.current += text;
            detectLogin(text);
          }
        }
      };

      ws.onerror = () => {
        setError("Connection failed");
      };

      ws.onclose = () => {
        setConnected(false);
      };
    } catch {
      setError("Failed to create WebSocket connection");
    }
  }, [host, port]);

  function detectLogin(_data: string) {
    if (loginSuccess || loginHandledRef.current) return;

    const lower = bufferRef.current.toLowerCase();

    const hasUsernamePrompt = lower.includes("login:") || lower.includes("username:") || lower.includes("user name:");
    const hasPasswordPrompt = lower.includes("password:");

    if (hasUsernamePrompt && !hasPasswordPrompt) {
      setAwaitingUsername(true);
      setWaitingForPassword(false);
    } else if (hasPasswordPrompt && !waitingForPassword) {
      setWaitingForPassword(true);
      setAwaitingUsername(false);
    }

    if (waitingForPassword) {
      const fullLines = bufferRef.current.split("\n").filter((l) => l.trim().length > 0);
      if (fullLines.length >= 3 || lower.includes("incorrect") || lower.includes("invalid") || lower.includes("failed")) {
        if (fullLines.length >= 3 && !lower.includes("incorrect") && !lower.includes("invalid") && !lower.includes("failed")) {
        const pass = lastSentRef.current.trim();
        const user = capturedUsernameRef.current || capturedUsername;
        setCapturedPassword(pass);
        capturedPasswordRef.current = pass;
        setCapturedUsername(user);
        capturedUsernameRef.current = user;
          loginHandledRef.current = true;
          setWaitingForPassword(false);
          setAwaitingUsername(false);
          handleLoginSuccess(user, pass);
        } else {
          setWaitingForPassword(false);
          setError("Login failed — check username and password");
        }
      }
    }
  }

  function handleLoginSuccess(user: string, pass: string) {
    onDetected?.(user, pass);

    const banner = bufferRef.current;
    bannerRef.current = banner;
    const bannerEntry: CommandEntry = { id: Date.now() - 1, command: "__banner__", output: banner };
    setCommandHistory((prev) => [bannerEntry, ...prev]);

    setLoginSuccess(true);
    setOutput((prev) => prev + `\r\n✓ Login captured — user: "${user}"${pass ? `, pass: "${pass}"` : ""}\r\n`);
  }

  async function saveLog() {
    setSaving(true);
    setError("");
    try {
      const token = typeof window !== "undefined" ? localStorage.getItem("auth_token") : null;
      const now = new Date();

      const logUser = capturedUsernameRef.current || capturedUsername;
      const logPass = capturedPasswordRef.current || capturedPassword;

      const logLines: string[] = [];
      logLines.push(`Session Log — ${host}:${port}`);
      logLines.push(`Date: ${now.toLocaleString()}`);
      logLines.push(`Type: Telnet`);
      if (logUser) logLines.push(`Username: ${logUser}`);
      if (logPass) logLines.push(`Password: ${logPass}`);
      logLines.push(`${"=".repeat(60)}`);
      logLines.push("");
      if (bannerRef.current) {
        logLines.push(bannerRef.current);
        logLines.push("");
      }
      for (const entry of commandHistory) {
        if (entry.command === "__banner__") continue;
        logLines.push(`[${new Date(entry.id).toLocaleTimeString()}] ${entry.command}`);
        if (entry.output) logLines.push(entry.output);
        logLines.push("");
      }
      logLines.push(`${"=".repeat(60)}`);
      logLines.push(`End of session — ${now.toLocaleString()}`);
      const logContent = logLines.join("\n");

      const oltRes = await fetch("http://localhost:8001/olt", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          host: host,
          port: port,
          username: logUser,
          password: logPass,
          connection_type: "telnet",
        }),
      });

      if (!oltRes.ok) {
        const err = await oltRes.json();
        throw new Error(err.detail || "Failed to save OLT");
      }

      const oltData = await oltRes.json();
      const oltId = oltData.id;

      let savedFilename = "";

      if (token) {
        const sessionId = crypto.randomUUID();

        await fetch(`http://localhost:8001/cli/session/start?olt_id=${oltId}`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
        });

        await fetch(
          `http://localhost:8001/cli/session/log?session_id=${sessionId}&command=${encodeURIComponent("__telnet_session__")}&output=${encodeURIComponent(logContent)}`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
          }
        );

        const saveRes = await fetch("http://localhost:8001/cli/session/save-log", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            content: logContent,
            host: host,
          }),
        });

        const saveData = await saveRes.json();
        savedFilename = saveData.filename || "";
      }

      setAutoSaved(true);
      setOutput((prev) => prev + `\r\n✓ Session saved to ${savedFilename}\r\n`);

      setTimeout(() => {
        disconnect();
        const user = capturedUsernameRef.current || capturedUsername;
        const pass = capturedPasswordRef.current || capturedPassword;
        onSaved?.({
          username: user,
          password: pass,
        });
      }, 1000);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  }

  function sendCommand(cmd: string) {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN || !cmd) return;

    if (awaitingUsername) {
      setCapturedUsername(cmd.trim());
      capturedUsernameRef.current = cmd.trim();
      setAwaitingUsername(false);
    }

    lastSentRef.current = cmd;

    const entry: CommandEntry = { id: Date.now(), command: cmd, output: "" };
    setCommandHistory((prev) => [...prev, entry]);
    currentCmdOutputRef.current = "";

    wsRef.current.send(new TextEncoder().encode(cmd + "\r\n"));
    setOutput((prev) => prev + cmd + "\r\n");
    setCommand("");

    setTimeout(() => {
      if (currentCmdOutputRef.current) {
        setCommandHistory((prev) =>
          prev.map((e) =>
            e.id === entry.id ? { ...e, output: currentCmdOutputRef.current } : e
          )
        );
      }
      inputRef.current?.focus();
    }, 500);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter") {
      sendCommand(command.trim());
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
      setCapturedUsername("");
      setCapturedPassword("");
      setAwaitingUsername(false);
      setWaitingForPassword(false);
      setAutoSaved(false);
      bufferRef.current = "";
      currentCmdOutputRef.current = "";
      lastSentRef.current = "";
      loginHandledRef.current = false;
      capturedUsernameRef.current = "";
      capturedPasswordRef.current = "";
      setTimeout(() => connect(), 300);
    } else {
      disconnect();
    }
    return () => disconnect();
  }, [open, connect, disconnect]);

  useEffect(() => {
    if (connected) {
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [connected]);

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
            <span className="text-xs font-semibold text-[var(--foreground)]">Telnet - {host}:{port}</span>
            {!connected && !error && <Loader2 size={12} className="animate-spin text-yellow-400" />}
            {connected && !loginSuccess && <span className="text-[10px] text-yellow-400">Connected</span>}
            {loginSuccess && !autoSaved && <span className="text-[10px] text-emerald-400 flex items-center gap-1"><Check size={10} /> Logged in</span>}
            {autoSaved && <span className="text-[10px] text-emerald-400 flex items-center gap-1"><Check size={10} /> Saved</span>}
            {error && <span className="text-[10px] text-red-400 flex items-center gap-1"><WifiOff size={10} /> {error}</span>}
          </div>
          <button
            onClick={onClose}
            className="flex h-6 w-6 items-center justify-center rounded-md text-[var(--muted-foreground)] hover:bg-[var(--muted)] hover:text-[var(--foreground)] transition-colors"
          >
            <X size={14} />
          </button>
        </div>

        <div ref={outputRef} className="flex-1 overflow-y-auto p-4 font-mono text-sm whitespace-pre leading-relaxed text-gray-300 bg-black min-h-[300px] max-h-[450px]">
          {output}
        </div>

        <div className="border-t border-[var(--border)] p-3 space-y-2">
          {loginSuccess && (
            <div className="flex items-center gap-2 text-[10px] text-emerald-400 bg-emerald-500/10 px-3 py-1.5 rounded-lg">
              <Check size={12} />
              {autoSaved
                ? `OLT saved`
                : `Login captured — ${capturedUsername ? `user: "${capturedUsername}"` : ""}${capturedPassword ? `, pass: "${capturedPassword}"` : ""}${commandHistory.length > 0 ? ` — ${commandHistory.length} cmd(s)` : ""}`
              }
            </div>
          )}
          <div className="flex items-center gap-2 bg-black rounded-lg border border-[var(--border)] px-3">
            <span className="text-[var(--primary)] font-mono text-sm shrink-0">&gt; </span>
            <input
              ref={inputRef}
              type="text"
              value={command}
              onChange={(e) => setCommand(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={
                awaitingUsername ? "username:" :
                waitingForPassword ? "password:" :
                connected ? "command..." : "connecting..."
              }
              disabled={!connected}
              className="flex-1 bg-transparent text-sm font-mono text-gray-200 placeholder-gray-600 focus:outline-none py-2.5"
            />
          </div>
          <div className="flex items-center gap-2">
            {!autoSaved && (
              <button
                onClick={saveLog}
                disabled={saving || !connected}
                className="flex-1 px-3 py-2 rounded-lg bg-[var(--primary)] text-white text-xs font-medium hover:opacity-90 transition-all disabled:opacity-40 flex items-center justify-center gap-1.5"
              >
                {saving ? <Loader2 size={12} className="animate-spin" /> : <Save size={12} />}
                {saving ? "Saving..." : "Save Log"}
              </button>
            )}
            {autoSaved && (
              <button
                onClick={() => { disconnect(); onSaved?.(); onClose(); }}
                className="flex-1 px-3 py-2 rounded-lg bg-[var(--primary)] text-white text-xs font-medium hover:opacity-90 transition-all flex items-center justify-center gap-1.5"
              >
                Close
              </button>
            )}
            <button
              onClick={onClose}
              className="px-3 py-2 rounded-lg border border-[var(--border)] text-[var(--muted-foreground)] text-xs font-medium hover:bg-[var(--muted)] transition-all"
            >
              Close
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
