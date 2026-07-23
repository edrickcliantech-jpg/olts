"use client";

import { useState, useCallback, useLayoutEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Settings2, Plus, Loader2, Trash2, Play } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { fetchOlts, fetchGraphConfigs, createGraphConfig, updateGraphConfig, deleteGraphConfig, fetchGraphValue } from "@/services/olt";
import { Modal } from "@/components/ui/Modal";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { CustomSelect } from "@/components/ui/CustomSelect";
import type { OLTRecord, GraphConfig } from "@/types";

type FormData = {
  label: string;
  command: string;
  regex: string;
};

const emptyForm: FormData = { label: "", command: "", regex: "" };

export default function GraphConfigOltPage() {
  const { user, fullAccess } = useAuth();
  const isAdmin = user?.role === "admin" || fullAccess;

  const [olts, setOlts] = useState<OLTRecord[]>([]);
  const [selectedOltId, setSelectedOltId] = useState<number | null>(null);
  const [configs, setConfigs] = useState<GraphConfig[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [openForm, setOpenForm] = useState(false);
  const [editing, setEditing] = useState<GraphConfig | null>(null);
  const [form, setForm] = useState<FormData>(emptyForm);

  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [testingId, setTestingId] = useState<number | null>(null);
  const [testResult, setTestResult] = useState<{ value: number | null; raw: string | null } | null>(null);

  const loadConfigs = useCallback(async () => {
    if (!selectedOltId) return;
    setLoading(true);
    try {
      const data = await fetchGraphConfigs(selectedOltId);
      setConfigs(data);
    } catch {
      setError("Failed to load graph configs");
    } finally {
      setLoading(false);
    }
  }, [selectedOltId]);

  useLayoutEffect(() => {
    let cancelled = false;
    const run = async () => {
      try {
        const data = await fetchOlts();
        if (!cancelled) {
          setOlts(data);
          if (data.length > 0 && !selectedOltId) {
            setSelectedOltId(data[0].id);
          }
        }
      } catch {
        if (!cancelled) setError("Failed to load OLTs");
      }
    };
    run();
    return () => { cancelled = true; };
  }, [selectedOltId]);

  useLayoutEffect(() => {
    loadConfigs();
  }, [loadConfigs]);

  const openAdd = () => {
    setEditing(null);
    setForm(emptyForm);
    setTestResult(null);
    setOpenForm(true);
  };

  const openEdit = (config: GraphConfig) => {
    setEditing(config);
    setForm({ label: config.label, command: config.command, regex: config.regex });
    setTestResult(null);
    setOpenForm(true);
  };

  const handleSave = async () => {
    if (!selectedOltId) return;
    if (!form.label.trim() || !form.command.trim() || !form.regex.trim()) {
      setError("All fields are required");
      return;
    }
    setSaving(true);
    setError("");
    try {
      if (editing) {
        await updateGraphConfig(editing.id, form);
      } else {
        await createGraphConfig(selectedOltId, form.label, form.command, form.regex);
      }
      setOpenForm(false);
      loadConfigs();
    } catch {
      setError("Failed to save graph config");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!confirmDeleteId) return;
    setDeleting(true);
    try {
      await deleteGraphConfig(confirmDeleteId);
      setConfirmDeleteId(null);
      loadConfigs();
    } catch {
      setError("Failed to delete graph config");
    } finally {
      setDeleting(false);
    }
  };

  const handleTest = async (configId: number) => {
    setTestingId(configId);
    setTestResult(null);
    try {
      const result = await fetchGraphValue(configId);
      setTestResult({ value: result.value, raw: result.raw_output });
    } catch {
      setTestResult({ value: null, raw: "Failed to fetch value" });
    } finally {
      setTestingId(null);
    }
  };

  return (
    <div className="h-full flex flex-col">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Settings2 size={18} className="text-[var(--primary)]" />
          <h1 className="text-sm font-semibold text-[var(--foreground)]">OLT Graph Config</h1>
        </div>
        {isAdmin && (
          <button
            onClick={openAdd}
            disabled={!selectedOltId}
            className="btn-primary text-xs px-3 py-1.5 rounded-lg flex items-center gap-1 disabled:opacity-50"
          >
            <Plus size={14} />
            Add Graph
          </button>
        )}
      </div>

      <div className="mb-4">
        <label className="text-[10px] text-[var(--muted-foreground)]/70 mb-1 block">Select OLT</label>
        <CustomSelect
          value={selectedOltId?.toString() || ""}
          onChange={(v) => setSelectedOltId(Number(v))}
          options={olts.map((o) => ({ value: o.id.toString(), label: `${o.name || o.host} (${o.host})` }))}
        />
      </div>

      {error && <div className="text-xs text-red-400 mb-3">{error}</div>}

      {loading ? (
        <div className="flex-1 flex items-center justify-center">
          <Loader2 className="animate-spin text-[var(--muted-foreground)]" size={20} />
        </div>
      ) : (
        <div className="flex-1 overflow-auto">
          {!selectedOltId ? (
            <div className="text-xs text-[var(--muted-foreground)] text-center py-8">Select an OLT to manage graph configs.</div>
          ) : configs.length === 0 ? (
            <div className="text-xs text-[var(--muted-foreground)] text-center py-8">No graph configs for this OLT.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-[var(--border)] text-[10px] uppercase tracking-wider text-[var(--muted-foreground)]/60">
                    <th className="text-left py-2.5 px-2 font-medium">Label</th>
                    <th className="text-left py-2.5 px-2 font-medium">Command</th>
                    <th className="text-left py-2.5 px-2 font-medium">Regex</th>
                    <th className="text-right py-2.5 px-2 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  <AnimatePresence mode="wait">
                    {configs.map((c, i) => (
                      <motion.tr
                        key={c.id}
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: i * 0.03, duration: 0.2 }}
                        className="border-b border-[var(--border)]/50 last:border-0 hover:bg-[var(--muted)]/30 transition-colors"
                      >
                        <td className="py-3 px-2 text-[var(--foreground)] font-medium">{c.label}</td>
                        <td className="py-3 px-2 font-mono text-[10px] text-[var(--muted-foreground)]">{c.command}</td>
                        <td className="py-3 px-2 font-mono text-[10px] text-[var(--muted-foreground)]">{c.regex}</td>
                        <td className="py-3 px-2 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              onClick={() => handleTest(c.id)}
                              disabled={testingId === c.id}
                              className="p-1.5 rounded-lg hover:bg-[var(--muted)] text-emerald-400/70 hover:text-emerald-400 transition-all disabled:opacity-50"
                              title="Test command"
                            >
                              {testingId === c.id ? <Loader2 size={14} className="animate-spin" /> : <Play size={14} />}
                            </button>
                            {isAdmin && (
                              <>
                                <button
                                  onClick={() => openEdit(c)}
                                  className="p-1.5 rounded-lg hover:bg-[var(--muted)] text-[var(--primary)]/60 hover:text-[var(--primary)] transition-all"
                                  title="Edit"
                                >
                                  <Settings2 size={14} />
                                </button>
                                <button
                                  onClick={() => setConfirmDeleteId(c.id)}
                                  className="p-1.5 rounded-lg hover:bg-[var(--muted)] text-red-400/60 hover:text-red-400 transition-all"
                                  title="Delete"
                                >
                                  <Trash2 size={14} />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </motion.tr>
                    ))}
                  </AnimatePresence>
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {testResult && (
        <div className="mt-3 rounded-lg border border-[var(--border)] bg-[var(--background)] p-3 text-xs">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[var(--muted-foreground)]">Test Result</span>
            <button onClick={() => setTestResult(null)} className="text-[10px] text-[var(--muted-foreground)] hover:text-[var(--foreground)]">Close</button>
          </div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[var(--muted-foreground)]">Parsed value:</span>
            <span className="font-mono text-[var(--foreground)]">{testResult.value ?? "—"}</span>
          </div>
          <pre className="mt-1 max-h-32 overflow-auto rounded bg-[var(--muted)]/30 p-2 text-[10px] text-[var(--muted-foreground)] whitespace-pre-wrap">
            {testResult.raw || "No output"}
          </pre>
        </div>
      )}

      <Modal
        open={openForm}
        onClose={() => setOpenForm(false)}
        title={editing ? "Edit Graph Config" : "Add Graph Config"}
      >
        <div className="space-y-3">
          <div>
            <label className="text-[10px] text-[var(--muted-foreground)]/70 mb-1 block">Label</label>
            <input
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-1.5 text-xs text-[var(--foreground)] outline-none focus:ring-2 focus:ring-[var(--ring)]"
              value={form.label}
              onChange={(e) => setForm((f) => ({ ...f, label: e.target.value }))}
              placeholder="e.g. CPU Usage"
            />
          </div>
          <div>
            <label className="text-[10px] text-[var(--muted-foreground)]/70 mb-1 block">Command</label>
            <input
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-1.5 text-xs text-[var(--foreground)] outline-none focus:ring-2 focus:ring-[var(--ring)] font-mono"
              value={form.command}
              onChange={(e) => setForm((f) => ({ ...f, command: e.target.value }))}
              placeholder="e.g. display cpu 0/6"
            />
          </div>
          <div>
            <label className="text-[10px] text-[var(--muted-foreground)]/70 mb-1 block">Regex</label>
            <input
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-1.5 text-xs text-[var(--foreground)] outline-none focus:ring-2 focus:ring-[var(--ring)] font-mono"
              value={form.regex}
              onChange={(e) => setForm((f) => ({ ...f, regex: e.target.value }))}
              placeholder="e.g. CPU Usage:\s*(\d+)%"
            />
            <p className="text-[10px] text-[var(--muted-foreground)]/50 mt-1">Use first capture group to extract numeric value.</p>
          </div>
          <div className="flex items-center justify-end gap-2 pt-2">
            <button onClick={() => setOpenForm(false)} className="btn-ghost text-xs px-3 py-1.5 rounded-lg">Cancel</button>
            <button onClick={handleSave} disabled={saving} className="btn-primary text-xs px-3 py-1.5 rounded-lg flex items-center gap-1 disabled:opacity-50">
              {saving && <Loader2 size={14} className="animate-spin" />}
              {editing ? "Save" : "Create"}
            </button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={confirmDeleteId !== null}
        onClose={() => setConfirmDeleteId(null)}
        onConfirm={handleDelete}
        title="Delete Graph Config"
        message="Are you sure you want to delete this graph config? This action cannot be undone."
        confirmLabel="Delete"
        loading={deleting}
      />
    </div>
  );
}
