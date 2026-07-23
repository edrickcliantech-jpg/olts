"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, Pencil, Trash2, Loader2, X, Network, Terminal } from "lucide-react";
import { fetchAllCommands, createCommand, updateCommand, deleteCommand, type CommandData, type CommandStep } from "@/services/olt-admin";
import { Modal } from "@/components/ui/Modal";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";


export function CommandList() {
  const [commands, setCommands] = useState<CommandData[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<CommandData | null>(null);
  const [commandType, setCommandType] = useState("");
  const [description, setDescription] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [connectionType, setConnectionType] = useState<"ssh" | "telnet">("ssh");
  const [sequence, setSequence] = useState<CommandStep[]>([{ cmd: "", desc: "" }]);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState<"all" | "ssh" | "telnet">("all");
  const PAGE_SIZE = 10;
  const [page, setPage] = useState(1);
  const prevFilteredLen = useRef(0);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchAllCommands();
      setCommands(data);
    } catch {
      setError("Failed to load commands");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  function openCreate() {
    setEditing(null);
    setCommandType(commands.length === 0 ? "login" : "");
    setDescription("");
    setIsActive(true);
    setConnectionType("ssh");
    setSequence([{ cmd: "", desc: "" }]);
    setError("");
    setShowModal(true);
  }

  function openEdit(c: CommandData) {
    setEditing(c);
    setCommandType(c.command_type);
    setDescription(c.description || "");
    setIsActive(c.is_active);
    setConnectionType((c.connection_type as "ssh" | "telnet") || "ssh");
    if (c.command_sequence && Array.isArray(c.command_sequence)) {
      setSequence(c.command_sequence);
    } else {
      setSequence([{ cmd: "", desc: "" }]);
    }
    setError("");
    setShowModal(true);
  }

  function addStep() {
    setSequence([...sequence, { cmd: "", desc: "" }]);
  }

  function removeStep(index: number) {
    if (sequence.length <= 1) return;
    setSequence(sequence.filter((_, i) => i !== index));
  }

  function updateStep(index: number, field: keyof CommandStep, value: string) {
    const updated = [...sequence];
    updated[index] = { ...updated[index], [field]: value };
    setSequence(updated);
  }

  async function handleSave() {
    if (!commandType.trim()) return;
    if (connectionType === "ssh" && !sequence.some(s => s.cmd.trim())) {
      setError("SSH commands require at least one command step.");
      return;
    }
    if (connectionType === "telnet" && !sequence.some(s => s.cmd.trim())) {
      setError("Telnet commands require at least one command step.");
      return;
    }

    setSaving(true);
    setError("");
    try {
      const lastStep = sequence.filter(s => s.cmd.trim()).slice(-1)[0];
      const cmdToSave = lastStep ? lastStep.cmd : "";
      const hasSequence = sequence.filter(s => s.cmd.trim()).length > 1;

      const payload = {
        command_type: commandType,
        description: description || undefined,
        is_active: isActive,
        connection_type: connectionType,
        command_sequence: hasSequence ? sequence.filter(s => s.cmd.trim()) : undefined,
      };

      if (editing) {
        await updateCommand(editing.id, payload);
      } else {
        await createCommand(payload);
      }
      setShowModal(false);
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (confirmDelete === null) return;
    try {
      await deleteCommand(confirmDelete);
      setConfirmDelete(null);
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to delete");
    }
  }

  const filteredCommands = activeTab === "all"
    ? commands
    : commands.filter(c => (c.connection_type || "ssh") === activeTab);

  useEffect(() => {
    if (filteredCommands.length !== prevFilteredLen.current) {
      prevFilteredLen.current = filteredCommands.length;
      setPage(1);
    }
  }, [filteredCommands.length]);

  const paginatedCommands = useMemo(() => filteredCommands.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE), [filteredCommands, page]);
  const totalPages = Math.ceil(filteredCommands.length / PAGE_SIZE);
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

  return (
    <div className="space-y-3">
      {error && <div className="text-xs text-red-400">{error}</div>}

      <div className="flex items-center justify-between">
        <h3 className="text-xs font-semibold text-[var(--foreground)]">Commands</h3>
        <button onClick={openCreate} className="flex items-center gap-1 px-2 py-1 rounded-lg bg-[var(--primary)] text-[10px] text-white font-medium hover:opacity-90 transition-all">
          <Plus size={12} /> Add Command
        </button>
      </div>

      <div className="flex gap-2 border-b border-[var(--border)] pb-2">
        {(["all", "ssh", "telnet"] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-3 py-1.5 rounded-lg text-[10px] font-medium transition-all ${
              activeTab === tab
                ? "bg-[var(--primary)] text-white"
                : "text-[var(--muted-foreground)] hover:bg-[var(--muted)]"
            }`}
          >
            {tab === "all" ? "All" : tab === "ssh" ? "SSH" : "Telnet"}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-6 text-xs text-[var(--muted-foreground)]">
          <Loader2 size={14} className="animate-spin mr-2" /> Loading...
        </div>
      ) : filteredCommands.length === 0 ? (
        <div className="text-xs text-center text-[var(--muted-foreground)]/70 py-4">
          {commands.length === 0 ? "No commands defined. Click Add Command to create one." : `No ${activeTab.toUpperCase()} commands.`}
        </div>
      ) : (
        <>
          <div className="space-y-2">
            <AnimatePresence>
              {paginatedCommands.map((c) => {
                  const connType = c.connection_type || "ssh";
                  const hasSequence = c.command_sequence && Array.isArray(c.command_sequence) && c.command_sequence.length > 1;

                  return (
                    <motion.div
                      key={c.id}
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      className="px-3 py-2.5 rounded-xl border border-[var(--border)]/50 bg-[var(--background)]"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-medium text-[var(--foreground)]">{c.command_type}</span>
                            <span className={`text-[9px] px-1.5 py-0.5 rounded ${c.is_active ? "text-emerald-400 bg-emerald-500/10" : "text-[var(--muted-foreground)]/50 bg-[var(--muted)]"}`}>
                              {c.is_active ? "Active" : "Inactive"}
                            </span>
                            <span className={`text-[9px] px-1.5 py-0.5 rounded flex items-center gap-0.5 ${
                              connType === "ssh"
                                ? "text-blue-400/70 bg-blue-500/10"
                                : "text-amber-400/70 bg-amber-500/10"
                            }`}>
                              {connType === "ssh" ? <Terminal size={9} /> : <Network size={9} />}
                              {connType.toUpperCase()}
                            </span>
                            {hasSequence && (
                              <span className="text-[9px] px-1.5 py-0.5 rounded text-purple-400/70 bg-purple-500/10">
                                {c.command_sequence!.length} steps
                              </span>
                            )}
                          </div>

                          {c.olt_id && c.olt_name && (
                            <div className="flex items-center gap-1 mt-1">
                              <span className="text-[10px] text-[var(--primary)]/80">Linked to: <span className="font-medium">{c.olt_name}</span></span>
                            </div>
                          )}

                          {hasSequence ? (
                            <div className="mt-2 space-y-1 rounded-lg bg-[var(--muted)]/50 px-2.5 py-2">
                              {c.command_sequence!.map((step: CommandStep, i: number) => (
                                <div key={i} className="flex items-start gap-2">
                                  <span className="text-[9px] font-mono text-[var(--primary)]/60 bg-[var(--primary)]/10 rounded px-1 shrink-0 mt-0.5">{i + 1}</span>
                                  <div className="min-w-0">
                                    <div className="text-[11px] font-mono text-[var(--foreground)] break-all">{step.cmd}</div>
                                    {step.desc && <div className="text-[9px] text-[var(--muted-foreground)]/60 mt-0.5">{step.desc}</div>}
                                  </div>
                                </div>
                              ))}
                            </div>
                           ) : (
                             <div className="mt-1.5 rounded-lg bg-[var(--muted)]/50 px-2.5 py-1.5">
                               <div className="text-[11px] font-mono text-[var(--muted-foreground)]">No command steps defined</div>
                             </div>
                           )}

                          {c.description && <div className="text-[10px] text-[var(--muted-foreground)]/60 mt-1 italic">{c.description}</div>}
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            onClick={() => { if (!c.olt_id) openEdit(c); }}
                            disabled={!!c.olt_id}
                            title={c.olt_id ? "Unlink from OLT first" : "Edit command"}
                            className={`p-1.5 rounded-lg transition-all ${c.olt_id ? "opacity-30 cursor-not-allowed" : "hover:bg-[var(--muted)] text-[var(--primary)]/60 hover:text-[var(--primary)]"}`}
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            onClick={() => { if (!c.olt_id) setConfirmDelete(c.id); }}
                            disabled={!!c.olt_id}
                            title={c.olt_id ? "Unlink from OLT first" : "Delete command"}
                            className={`p-1.5 rounded-lg transition-all ${c.olt_id ? "opacity-30 cursor-not-allowed" : "hover:bg-[var(--muted)] text-red-400/60 hover:text-red-400"}`}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
          </AnimatePresence>
          </div>
          {paginationControls}
        </>
      )}

      <Modal open={showModal} onClose={() => setShowModal(false)} title={editing ? "Edit Command" : "New Command"} size="md">
        <div className="space-y-4">
          <div>
            <label className="text-[10px] uppercase tracking-wider text-[var(--muted-foreground)]/70 font-medium">Command Type</label>
            <input
              list="command-types"
              value={commandType}
              onChange={(e) => setCommandType(e.target.value)}
              placeholder={commands.length === 0 ? "e.g. login" : "Type or select..."}
              className="mt-1 w-full px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--background)] text-sm text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--ring)] transition-all"
            />
            <datalist id="command-types">
              {[...new Set(commands.map(c => c.command_type))].map((ct) => (
                <option key={ct} value={ct} />
              ))}
            </datalist>
          </div>

          <div>
            <label className="text-[10px] uppercase tracking-wider text-[var(--muted-foreground)]/70 font-medium">Connection Type</label>
            <div className="flex gap-2 mt-1">
              <button
                type="button"
                onClick={() => setConnectionType("ssh")}
                className={`flex-1 flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border text-sm font-medium transition-all ${
                  connectionType === "ssh"
                    ? "border-blue-500/50 text-blue-400 bg-blue-500/10"
                    : "border-[var(--border)] text-[var(--muted-foreground)] hover:bg-[var(--muted)]"
                }`}
              >
                <Terminal size={14} /> SSH
              </button>
              <button
                type="button"
                onClick={() => setConnectionType("telnet")}
                className={`flex-1 flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border text-sm font-medium transition-all ${
                  connectionType === "telnet"
                    ? "border-amber-500/50 text-amber-400 bg-amber-500/10"
                    : "border-[var(--border)] text-[var(--muted-foreground)] hover:bg-[var(--muted)]"
                }`}
              >
                <Network size={14} /> Telnet
              </button>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label className="text-[10px] uppercase tracking-wider text-[var(--muted-foreground)]/70 font-medium">Command Sequence</label>
              <button onClick={addStep} className="text-[10px] text-[var(--primary)] hover:underline flex items-center gap-0.5">
                <Plus size={10} /> Add Step
              </button>
            </div>
            {(connectionType === "ssh" || connectionType === "telnet") && !sequence.some(s => s.cmd.trim()) && (
              <div className="text-[10px] text-amber-400 mt-1">{connectionType.toUpperCase()} requires at least one command step.</div>
            )}
            <div className="mt-1 space-y-2">
              {sequence.map((step, index) => (
                <div key={index} className="flex items-start gap-2">
                  <div className="flex items-center justify-center w-5 h-8 text-[10px] text-[var(--muted-foreground)]/50 shrink-0 pt-2">
                    {index + 1}
                  </div>
                  <div className="flex-1 space-y-1">
                    <input
                      value={step.cmd}
                      onChange={(e) => updateStep(index, "cmd", e.target.value)}
                      placeholder={sequence.length === 1 ? "e.g. display version" : `Step ${index + 1} command`}
                      className="w-full px-3 py-2 rounded-xl border border-[var(--border)] bg-[var(--background)] text-sm text-[var(--foreground)] font-mono focus:outline-none focus:ring-2 focus:ring-[var(--ring)] transition-all"
                    />
                    <input
                      value={step.desc}
                      onChange={(e) => updateStep(index, "desc", e.target.value)}
                      placeholder="Description (optional)"
                      className="w-full px-3 py-1.5 rounded-xl border border-[var(--border)] bg-[var(--background)] text-[10px] text-[var(--muted-foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--ring)] transition-all"
                    />
                  </div>
                  <button
                    onClick={() => removeStep(index)}
                    disabled={sequence.length <= 1}
                    className="mt-2 p-1 rounded-lg hover:bg-[var(--muted)] text-red-400/60 hover:text-red-400 transition-all disabled:opacity-20 disabled:cursor-not-allowed"
                  >
                    <X size={12} />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div>
            <label className="text-[10px] uppercase tracking-wider text-[var(--muted-foreground)]/70 font-medium">Description</label>
            <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What does this command do?" className="mt-1 w-full px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--background)] text-sm text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--ring)] transition-all" />
          </div>

          {error && <div className="text-xs text-red-400">{error}</div>}

          <div className="flex gap-3 pt-2">
            <button onClick={() => setShowModal(false)} className="flex-1 px-4 py-2.5 rounded-xl border border-emerald-500/30 text-sm text-emerald-400 hover:bg-emerald-500/10 transition-all">Cancel</button>
            <button onClick={handleSave} disabled={saving || !commandType.trim() || ((connectionType === "ssh" || connectionType === "telnet") && !sequence.some(s => s.cmd.trim()))} className="flex-1 px-4 py-2.5 rounded-xl bg-[var(--primary)] text-sm text-white font-medium hover:opacity-90 disabled:opacity-30 transition-all flex items-center justify-center gap-1.5">
              {saving && <Loader2 size={14} className="animate-spin" />} {saving ? "Saving..." : "Save"}
            </button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog open={confirmDelete !== null} onClose={() => setConfirmDelete(null)} onConfirm={handleDelete} title="Delete Command" message="Are you sure? This action cannot be undone." confirmLabel="Delete" />
    </div>
  );
}
