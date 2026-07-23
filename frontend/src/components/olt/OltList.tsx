"use client";

import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, Pencil, Trash2, Loader2, ArrowUpDown, ChevronDown, ChevronRight, X, Terminal } from "lucide-react";
import { fetchOlts, createOlt, updateOlt, deleteOlt, fetchOltPingAll, type OLTRecord } from "@/services/olt";
import { fetchAllCommands, type CommandData } from "@/services/olt-admin";
import { Modal } from "@/components/ui/Modal";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { CommandRunner } from "./CommandRunner";
import { CommandTestInline } from "./CommandTestInline";

function IpInput({ value, onChange, disabled }: { value: string; onChange: (v: string) => void; disabled?: boolean }) {
  const parts = (value || "").split(".");
  const [octets, setOctets] = useState<string[]>([
    parts[0] || "", parts[1] || "", parts[2] || "", parts[3] || "",
  ]);
  const refs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    const p = value.split(".");
    setOctets([p[0] || "", p[1] || "", p[2] || "", p[3] || ""]);
  }, [value]);

  function handleChange(index: number, val: string) {
    const digits = val.replace(/\D/g, "");
    if (!digits) {
      const next = [...octets];
      next[index] = "";
      setOctets(next);
      onChange(next.join("."));
      return;
    }
    const num = parseInt(digits, 10);
    if (num > 255) return;
    const next = [...octets];
    next[index] = digits;
    setOctets(next);
    onChange(next.join("."));
    if (digits.length >= 3 && index < 3) {
      refs.current[index + 1]?.focus();
    }
  }

  function handleKeyDown(index: number, e: React.KeyboardEvent) {
    if (e.key === "Backspace" && octets[index] === "" && index > 0) {
      refs.current[index - 1]?.focus();
    }
    if (e.key === "." || e.key === "ArrowRight") {
      if (index < 3) refs.current[index + 1]?.focus();
      e.preventDefault();
    }
    if (e.key === "ArrowLeft") {
      if (index > 0) refs.current[index - 1]?.focus();
      e.preventDefault();
    }
  }

  function handlePaste(e: React.ClipboardEvent) {
    e.preventDefault();
    const text = e.clipboardData.getData("text").replace(/[^0-9.]/g, "");
    const p = text.split(".").slice(0, 4);
    const next = p.map((part, i) => {
      const digits = (part || "").replace(/\D/g, "").slice(0, 3);
      const num = parseInt(digits, 10);
      return digits && num > 255 ? "255" : digits;
    });
    while (next.length < 4) next.push("");
    setOctets(next);
    onChange(next.join("."));
    const lastFilled = next.reduce((acc, v, i) => (v ? i : acc), 0);
    const focusIdx = Math.min(lastFilled + (next[lastFilled]?.length === 3 ? 1 : 0), 3);
    refs.current[focusIdx]?.focus();
  }

  return (
    <div className="flex items-center gap-0 mt-1">
      {octets.map((octet, i) => (
        <div key={i} className="flex items-center">
          <input
            ref={(el) => { refs.current[i] = el; }}
            value={octet}
            onChange={(e) => handleChange(i, e.target.value)}
            onKeyDown={(e) => handleKeyDown(i, e)}
            onPaste={i === 0 ? handlePaste : undefined}
            placeholder="0"
            maxLength={3}
            disabled={disabled}
            className="w-12 h-[38px] text-center text-sm font-mono rounded-l-lg border border-[var(--border)] bg-[var(--background)] text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--ring)] transition-all disabled:opacity-40 disabled:cursor-not-allowed"
            style={{ borderRadius: i === 0 ? "0.75rem 0 0 0.75rem" : i === 3 ? "0 0.75rem 0.75rem 0" : "0" }}
          />
          {i < 3 && (
            <span className="text-[var(--muted-foreground)]/50 text-sm font-mono px-0.5 select-none">.</span>
          )}
        </div>
      ))}
    </div>
  );
}

export function OltList({ onRefresh }: { onRefresh?: () => void }) {
  const [olts, setOlts] = useState<OLTRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<OLTRecord | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [oltStatus, setOltStatus] = useState<Record<number, boolean>>({});
  const [pinging, setPinging] = useState(false);
  const [expandedOlt, setExpandedOlt] = useState<number | null>(null);
  const [allCommands, setAllCommands] = useState<CommandData[]>([]);
  const prevLen = useRef(0);
  const [selectedCmdId, setSelectedCmdId] = useState<number | null>(null);
  const [testingCommand, setTestingCommand] = useState(false);
  const [commandTestResult, setCommandTestResult] = useState<{ success: boolean; message: string; output?: string | null } | null>(null);
  const [detectedBrand, setDetectedBrand] = useState<string | null>(null);
  const [detectedModel, setDetectedModel] = useState<string | null>(null);
  const PAGE_SIZE = 10;
  const [page, setPage] = useState(1);

  const [form, setForm] = useState({
    name: "",
    host: "",
    port: "22",
    location: "",
    connection_type: "ssh",
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchOlts();
      setOlts(data);
    } catch {
      setError("Failed to load data");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    fetchAllCommands().then(setAllCommands).catch(() => {});
  }, []);

  function parseOltInfo(output: string | null | undefined): { brand: string | null; model: string | null } {
    if (!output) return { brand: null, model: null };
    let brand: string | null = null;
    let model: string | null = null;
    const lower = output.toLowerCase();
    if (lower.includes("huawei") || lower.includes("ma56") || lower.includes("ma58")) brand = "Huawei";
    else if (lower.includes("zte") || lower.includes("zxa")) brand = "ZTE";
    else if (lower.includes("vols") || lower.includes("vsol")) brand = "VSOL";
    else if (lower.includes("fiberhome") || lower.includes("an5")) brand = "FiberHome";
    else if (lower.includes("nokia") || lower.includes("isam")) brand = "Nokia";
    else if (lower.includes("calix")) brand = "Calix";
    const productMatch = output.match(/PRODUCT\s*:\s*(\S+)/i);
    if (productMatch) model = productMatch[1];
    else {
      const modelMatch = output.match(/(MA\d+\S*|VSOL\d+\S*|ZXA\d+\S*|AN5\d+\S*|E\d{2,}\S*)/i);
      if (modelMatch) model = modelMatch[1];
    }
    return { brand, model };
  }

  const pingAll = useCallback(async () => {
    setPinging(true);
    try {
      const results = await fetchOltPingAll();
      setOltStatus(results);
    } catch {
      const offline: Record<number, boolean> = {};
      olts.forEach((olt) => { offline[olt.id] = false; });
      setOltStatus(offline);
    } finally {
      setPinging(false);
    }
  }, [olts]);

  useEffect(() => {
    if (olts.length === 0) return;
    pingAll();
    const interval = setInterval(pingAll, 10000);
    return () => clearInterval(interval);
  }, [olts, pingAll]);

  useEffect(() => {
    if (olts.length !== prevLen.current) {
      prevLen.current = olts.length;
      setPage(1);
    }
  }, [olts.length]);

  const paginatedOlts = olts.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const totalPages = Math.ceil(olts.length / PAGE_SIZE);
  const paginationControls = totalPages > 1 ? (
    <div className="flex items-center justify-between mt-4 pt-4 border-t border-[var(--border)]">
      <span className="text-[10px] text-[var(--muted-foreground)]/50">Page {page} of {totalPages}</span>
      <div className="flex items-center gap-1">
        <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1} className="px-2.5 py-1 rounded-lg text-[10px] border border-[var(--border)] text-[var(--muted-foreground)] hover:bg-[var(--muted)] disabled:opacity-30 disabled:cursor-not-allowed transition-all">Prev</button>
        {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
          <button key={p} onClick={() => setPage(p)} className={`w-7 h-7 rounded-lg text-[10px] font-medium transition-all ${p === page ? "bg-[var(--primary)] text-white" : "border border-[var(--border)] text-[var(--muted-foreground)] hover:bg-[var(--muted)]"}`}>{p}</button>
        ))}
        <button onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page >= totalPages} className="px-2.5 py-1 rounded-lg text-[10px] border border-[var(--border)] text-[var(--muted-foreground)] hover:bg-[var(--muted)] disabled:opacity-30 disabled:cursor-not-allowed transition-all">Next</button>
      </div>
    </div>
  ) : null;

  function openCreate() {
    setEditing(null);
    setForm({ name: "", host: "", port: "22", location: "", connection_type: "ssh" });
    setSelectedCmdId(null);
    setCommandTestResult(null);
    setDetectedBrand(null);
    setDetectedModel(null);
    setError("");
    setShowModal(true);
  }

  function openEdit(olt: OLTRecord) {
    setEditing(olt);
    setForm({
      name: olt.name || "",
      host: olt.host,
      port: String(olt.port),
      location: olt.location || "",
      connection_type: olt.connection_type || "ssh",
    });
    const cmdForOlt = allCommands.find(c => c.olt_id === olt.id);
    setSelectedCmdId(cmdForOlt?.id || null);
    setCommandTestResult(null);
    setDetectedBrand(null);
    setDetectedModel(null);
    setError("");
    setShowModal(true);
  }

  const isIpComplete = form.host.split(".").filter(p => p.trim() !== "").length === 4;
  const isFormValid = isIpComplete && form.name.trim() && form.location.trim() && selectedCmdId && commandTestResult?.success;

  async function handleSave() {
    if (!isFormValid) return;
    setSaving(true);
    setError("");
    try {
      const base = {
        host: form.host.trim(),
        port: parseInt(form.port) || 22,
        name: form.name.trim() || undefined,
        location: form.location.trim() || undefined,
        connection_type: form.connection_type,
        vendor: detectedBrand || undefined,
        model: detectedModel || undefined,
      };
      let savedOlt: OLTRecord;
      if (editing) {
        savedOlt = await updateOlt(editing.id, base);
      } else {
        savedOlt = await createOlt(base);
      }
      if (selectedCmdId && savedOlt?.id) {
        const { updateCommand } = await import("@/services/olt-admin");
        await updateCommand(selectedCmdId, { olt_id: savedOlt.id });
      }
      setShowModal(false);
      load();
      onRefresh?.();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (confirmDelete === null) return;
    try {
      await deleteOlt(confirmDelete);
      setConfirmDelete(null);
      load();
      onRefresh?.();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to delete");
    }
  }

  return (
    <div className="space-y-3">
      {error && <div className="text-xs text-red-400">{error}</div>}

      <div className="flex items-center justify-between">
        <h3 className="text-xs font-semibold text-[var(--foreground)]">OLT Devices</h3>
        <button onClick={openCreate} className="flex items-center gap-1 px-2 py-1 rounded-lg bg-[var(--primary)] text-[10px] text-white font-medium hover:opacity-90 transition-all">
          <Plus size={12} /> Add OLT
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-6 text-xs text-[var(--muted-foreground)]">
          <Loader2 size={14} className="animate-spin mr-2" /> Loading...
        </div>
      ) : olts.length === 0 ? (
        <div className="text-xs text-center text-[var(--muted-foreground)]/70 py-4">No OLTs configured.</div>
      ) : (
        <>
          <div className="space-y-2">
            <AnimatePresence>
              {paginatedOlts.map((olt) => {
              const connType = olt.connection_type || "ssh";
              return (
              <div key={olt.id}>
              <motion.div
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                className="px-3 py-2.5 rounded-xl border border-[var(--border)]/50 bg-[var(--background)]"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <button
                        onClick={pingAll}
                        disabled={pinging}
                        className={`p-0.5 rounded transition-all ${
                          pinging ? "animate-spin text-[var(--muted-foreground)]" :
                          oltStatus[olt.id] === true ? "text-emerald-400 hover:text-emerald-300" : oltStatus[olt.id] === false ? "text-red-400 hover:text-red-300" : "text-gray-500"
                        }`}
                        title={pinging ? "Pinging..." : oltStatus[olt.id] === true ? "Online" : oltStatus[olt.id] === false ? "Offline" : "Unknown"}
                      >
                        <ArrowUpDown size={14} />
                      </button>
                      <span className="text-sm font-medium text-[var(--foreground)]">{olt.name || olt.host}</span>
                       <span className={`text-[9px] px-1.5 py-0.5 rounded flex items-center gap-0.5 ${
                         connType === "ssh" ? "text-blue-400/70 bg-blue-500/10" : "text-amber-400/70 bg-amber-500/10"
                       }`}>
                         {connType.toUpperCase()}
                        </span>
                        {olt.vendor && <span className="text-[9px] px-1.5 py-0.5 rounded bg-[var(--muted)]/50 text-[var(--muted-foreground)]">{olt.vendor}</span>}
                        {olt.model && <span className="text-[9px] px-1.5 py-0.5 rounded bg-[var(--muted)]/50 text-[var(--muted-foreground)]">{olt.model}</span>}
                      </div>
                     <div className="text-[10px] font-mono text-[var(--muted-foreground)] mt-0.5">{olt.host}:{olt.port}</div>
                    {olt.location && <div className="text-[10px] text-[var(--muted-foreground)]/60 mt-0.5">{olt.location}</div>}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => setExpandedOlt(expandedOlt === olt.id ? null : olt.id)}
                      className={`p-1.5 rounded-lg hover:bg-[var(--muted)] transition-all ${
                        expandedOlt === olt.id ? "text-[var(--primary)]" : "text-[var(--muted-foreground)]/60 hover:text-[var(--muted-foreground)]"
                      }`}
                      title="Run commands"
                    >
                      {expandedOlt === olt.id ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                    </button>
                    <button onClick={() => openEdit(olt)} className="p-1.5 rounded-lg hover:bg-[var(--muted)] text-[var(--primary)]/60 hover:text-[var(--primary)] transition-all">
                      <Pencil size={14} />
                    </button>
                    <button onClick={() => setConfirmDelete(olt.id)} className="p-1.5 rounded-lg hover:bg-[var(--muted)] text-red-400/60 hover:text-red-400 transition-all">
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              </motion.div>
              {expandedOlt === olt.id && (
                <CommandRunner
                  olt={olt}
                  oltOnline={oltStatus[olt.id] === true}
                />
              )}
              </div>
              );
            })}
          </AnimatePresence>
          </div>
          {paginationControls}
        </>
      )}

      <Modal open={showModal} onClose={() => setShowModal(false)} title={editing ? "Edit OLT" : "Add OLT"} size="md">
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-[10px] uppercase tracking-wider text-[var(--muted-foreground)]/70 font-medium">Name *</label>
              <input value={form.name} disabled={testingCommand} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Main OLT Manila" className="mt-1 w-full px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--background)] text-sm text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--ring)] transition-all disabled:opacity-40 disabled:cursor-not-allowed" />
            </div>
            <div>
              <label className="text-[10px] uppercase tracking-wider text-[var(--muted-foreground)]/70 font-medium">Location *</label>
              <input value={form.location} disabled={testingCommand} onChange={(e) => setForm({ ...form, location: e.target.value })} placeholder="e.g. Manila Data Center" className="mt-1 w-full px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--background)] text-sm text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--ring)] transition-all disabled:opacity-40 disabled:cursor-not-allowed" />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="text-[10px] uppercase tracking-wider text-[var(--muted-foreground)]/70 font-medium">IP Address *</label>
              <IpInput value={form.host} onChange={(v) => { setForm({ ...form, host: v }); setCommandTestResult(null); setDetectedBrand(null); setDetectedModel(null); }} disabled={testingCommand} />
            </div>
            <div>
              <label className="text-[10px] uppercase tracking-wider text-[var(--muted-foreground)]/70 font-medium">Port</label>
              <input value={form.port} disabled={testingCommand} onChange={(e) => { const v = e.target.value.replace(/\D/g, ""); if (v === "" || (parseInt(v) >= 1 && parseInt(v) <= 65535)) setForm({ ...form, port: v }); }} placeholder="22" className="mt-1 w-full px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--background)] text-sm text-[var(--foreground)] font-mono focus:outline-none focus:ring-2 focus:ring-[var(--ring)] transition-all disabled:opacity-40 disabled:cursor-not-allowed" />
            </div>
            <div>
              <label className="text-[10px] uppercase tracking-wider text-[var(--muted-foreground)]/70 font-medium">Connection</label>
              <select value={form.connection_type} disabled={testingCommand} onChange={(e) => {
                const type = e.target.value;
                setForm({ ...form, connection_type: type, port: type === "telnet" ? "23" : "22" });
                setSelectedCmdId(null);
                setCommandTestResult(null);
                setDetectedBrand(null);
                setDetectedModel(null);
              }} className="mt-1 w-full px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--background)] text-sm text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--ring)] transition-all disabled:opacity-40 disabled:cursor-not-allowed">
                <option value="ssh">SSH</option>
                <option value="telnet">Telnet</option>
              </select>
            </div>
          </div>

          <div>
            <label className="text-[10px] uppercase tracking-wider text-[var(--muted-foreground)]/70 font-medium">Commands</label>
            <select
              value={selectedCmdId || ""}
              disabled={testingCommand}
              onChange={(e) => {
                const id = parseInt(e.target.value);
                setSelectedCmdId(id || null);
                setCommandTestResult(null);
                setDetectedBrand(null);
                setDetectedModel(null);
              }}
              className="mt-1 w-full px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--background)] text-sm text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--ring)] transition-all disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <option value="">No commands assigned</option>
              {allCommands
                .filter((c, i, arr) => arr.findIndex(x => x.id === c.id) === i)
                .filter(c => (c.connection_type || "ssh") === form.connection_type)
                .map(c => (
                  <option key={c.id} value={c.id}>
                    {c.command_type.replace(/_/g, " ")}
                  </option>
                ))}
            </select>
            <div className="text-[9px] text-[var(--muted-foreground)]/40 mt-1">
              Optional. Select a command config to test connectivity before saving.
            </div>
          </div>

          {selectedCmdId && isIpComplete && form.name.trim() && form.location.trim() && (
            <CommandTestInline
              host={form.host.trim()}
              port={parseInt(form.port) || (form.connection_type === "telnet" ? 23 : 22)}
              connectionType={form.connection_type}
              commandType={allCommands.find(c => c.id === selectedCmdId)?.command_type || "login"}
              commandSequence={allCommands.find(c => c.id === selectedCmdId)?.command_sequence || null}
              onStart={() => setTestingCommand(true)}
              onResult={(result) => {
                setCommandTestResult(result);
                setTestingCommand(false);
                if (result.success) {
                  const info = parseOltInfo(result.output);
                  setDetectedBrand(result.vendor || info.brand);
                  setDetectedModel(result.model || info.model);
                } else {
                  setDetectedBrand(null);
                  setDetectedModel(null);
                }
              }}
            />
          )}

          {detectedBrand && (
            <div className="flex items-center gap-3 px-3 py-2 rounded-xl bg-emerald-500/5 border border-emerald-500/20">
              <span className="text-[10px] uppercase tracking-wider text-[var(--muted-foreground)]/70 font-medium">Detected:</span>
              <span className="text-xs font-medium text-emerald-400">{detectedBrand}</span>
              {detectedModel && <span className="text-xs text-emerald-400/70">{detectedModel}</span>}
            </div>
          )}

          {error && <div className="text-xs text-red-400">{error}</div>}
          <div className="flex gap-3 pt-2">
            <button onClick={() => setShowModal(false)} className="flex-1 px-4 py-2.5 rounded-xl border border-emerald-500/30 text-sm text-emerald-400 hover:bg-emerald-500/10 transition-all">Cancel</button>
            <button
              onClick={handleSave}
              disabled={saving || !isFormValid}
              className="flex-1 px-4 py-2.5 rounded-xl bg-[var(--primary)] text-sm text-white font-medium hover:opacity-90 disabled:opacity-30 transition-all flex items-center justify-center gap-1.5"
            >
              {saving && <Loader2 size={14} className="animate-spin" />} {saving ? "Saving..." : editing ? "Update" : "Add OLT"}
            </button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog open={confirmDelete !== null} onClose={() => setConfirmDelete(null)} onConfirm={handleDelete} title="Delete OLT" message="Are you sure? This will permanently remove this OLT device." confirmLabel="Delete" />
    </div>
  );
}
