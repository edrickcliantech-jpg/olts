"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Database, Loader2, Plus, Trash2, RefreshCw, X, ArrowUpDown, Link2 } from "lucide-react";
import {
  fetchDbaProfiles,
  createDbaProfile,
  deleteDbaProfile,
  fetchTrafficTables,
  createTrafficTable,
  deleteTrafficTable,
  fetchLineProfiles,
  createLineProfile,
  deleteLineProfile,
  type TrafficTable,
} from "@/services/olt-admin";
import { fetchOlts } from "@/services/olt";

interface OLT {
  id: number;
  name: string | null;
  host: string;
  connection_type: string;
}

interface DbaProfile {
  id: number;
  name: string;
  type: string;
  assure: string;
  max: string;
}

interface LineProfile {
  id: number;
  name: string;
}

type TabType = "dba" | "traffic" | "line";

export default function DbaProfilesPage() {
  const [olts, setOlts] = useState<OLT[]>([]);
  const [selectedOltId, setSelectedOltId] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState<TabType>("dba");

  // DBA Profiles state
  const [profiles, setProfiles] = useState<DbaProfile[]>([]);
  const [loadingDba, setLoadingDba] = useState(false);
  const [showAddDba, setShowAddDba] = useState(false);
  const [newDba, setNewDba] = useState({ name: "", assure_mbps: "10", max_mbps: "10" });
  const [creatingDba, setCreatingDba] = useState(false);
  const [deletingDba, setDeletingDba] = useState<string | null>(null);

  // Traffic Tables state
  const [trafficTables, setTrafficTables] = useState<TrafficTable[]>([]);
  const [loadingTraffic, setLoadingTraffic] = useState(false);
  const [showAddTraffic, setShowAddTraffic] = useState(false);
  const [newTraffic, setNewTraffic] = useState({ name: "", cir: "10240", pir: "10240", index: "" });
  const [creatingTraffic, setCreatingTraffic] = useState(false);
  const [deletingTraffic, setDeletingTraffic] = useState<number | null>(null);

  // Line Profiles state
  const [lineProfiles, setLineProfiles] = useState<LineProfile[]>([]);
  const [loadingLine, setLoadingLine] = useState(false);
  const [showAddLine, setShowAddLine] = useState(false);
  const [newLine, setNewLine] = useState({ name: "", dba_profile_id: "", vlan: "" });
  const [creatingLine, setCreatingLine] = useState(false);
  const [deletingLine, setDeletingLine] = useState<string | null>(null);

  const [error, setError] = useState("");

  useEffect(() => {
    fetchOlts().then(setOlts).catch(() => {});
  }, []);

  // ==================== DBA PROFILES ====================

  const loadDbaProfiles = async () => {
    if (!selectedOltId) return;
    setLoadingDba(true);
    setError("");
    try {
      const result = await fetchDbaProfiles(selectedOltId);
      if (result.success) {
        setProfiles(result.profiles || []);
      } else {
        setError(result.message || "Failed to load DBA profiles");
        setProfiles([]);
      }
    } catch {
      setError("Failed to load DBA profiles");
      setProfiles([]);
    } finally {
      setLoadingDba(false);
    }
  };

  const handleCreateDba = async () => {
    if (!selectedOltId || !newDba.name.trim()) return;
    setCreatingDba(true);
    setError("");
    try {
      const result = await createDbaProfile(selectedOltId, newDba.name.trim(), parseInt(newDba.assure_mbps), parseInt(newDba.max_mbps));
      if (result.success) {
        setShowAddDba(false);
        setNewDba({ name: "", assure_mbps: "10", max_mbps: "10" });
        await loadDbaProfiles();
      } else {
        setError(result.message || "Failed to create DBA profile");
      }
    } catch {
      setError("Failed to create DBA profile");
    } finally {
      setCreatingDba(false);
    }
  };

  const handleDeleteDba = async (profileName: string) => {
    if (!selectedOltId) return;
    setDeletingDba(profileName);
    setError("");
    try {
      const result = await deleteDbaProfile(selectedOltId, profileName);
      if (result.success) {
        await loadDbaProfiles();
      } else {
        setError(result.message || "Failed to delete DBA profile");
      }
    } catch {
      setError("Failed to delete DBA profile");
    } finally {
      setDeletingDba(null);
    }
  };

  // ==================== TRAFFIC TABLES ====================

  const loadTrafficTables = async () => {
    if (!selectedOltId) return;
    setLoadingTraffic(true);
    setError("");
    try {
      const result = await fetchTrafficTables(selectedOltId);
      if (result.success) {
        setTrafficTables(result.tables || []);
      } else {
        setError(result.message || "Failed to load traffic tables");
        setTrafficTables([]);
      }
    } catch {
      setError("Failed to load traffic tables");
      setTrafficTables([]);
    } finally {
      setLoadingTraffic(false);
    }
  };

  const handleCreateTraffic = async () => {
    if (!selectedOltId || !newTraffic.name.trim()) return;
    setCreatingTraffic(true);
    setError("");
    try {
      const index = newTraffic.index ? parseInt(newTraffic.index) : undefined;
      const result = await createTrafficTable(selectedOltId, newTraffic.name.trim(), parseInt(newTraffic.cir), parseInt(newTraffic.pir), index);
      if (result.success) {
        setShowAddTraffic(false);
        setNewTraffic({ name: "", cir: "10240", pir: "10240", index: "" });
        await loadTrafficTables();
      } else {
        setError(result.message || "Failed to create traffic table");
      }
    } catch {
      setError("Failed to create traffic table");
    } finally {
      setCreatingTraffic(false);
    }
  };

  const handleDeleteTraffic = async (index: number) => {
    if (!selectedOltId) return;
    setDeletingTraffic(index);
    setError("");
    try {
      const result = await deleteTrafficTable(selectedOltId, index);
      if (result.success) {
        await loadTrafficTables();
      } else {
        setError(result.message || "Failed to delete traffic table");
      }
    } catch {
      setError("Failed to delete traffic table");
    } finally {
      setDeletingTraffic(null);
    }
  };

  // ==================== LINE PROFILES ====================

  const loadLineProfiles = async () => {
    if (!selectedOltId) return;
    setLoadingLine(true);
    setError("");
    try {
      const result = await fetchLineProfiles(selectedOltId);
      if (result.success) {
        setLineProfiles(result.profiles || []);
      } else {
        setError(result.message || "Failed to load line profiles");
        setLineProfiles([]);
      }
    } catch {
      setError("Failed to load line profiles");
      setLineProfiles([]);
    } finally {
      setLoadingLine(false);
    }
  };

  const handleCreateLine = async () => {
    if (!selectedOltId || !newLine.name.trim() || !newLine.dba_profile_id) return;
    setCreatingLine(true);
    setError("");
    try {
      const vlan = newLine.vlan ? parseInt(newLine.vlan) : undefined;
      const result = await createLineProfile(selectedOltId, newLine.name.trim(), parseInt(newLine.dba_profile_id), vlan);
      if (result.success) {
        setShowAddLine(false);
        setNewLine({ name: "", dba_profile_id: "", vlan: "" });
        await loadLineProfiles();
      } else {
        setError(result.message || "Failed to create line profile");
      }
    } catch {
      setError("Failed to create line profile");
    } finally {
      setCreatingLine(false);
    }
  };

  const handleDeleteLine = async (profileName: string) => {
    if (!selectedOltId) return;
    setDeletingLine(profileName);
    setError("");
    try {
      const result = await deleteLineProfile(selectedOltId, profileName);
      if (result.success) {
        await loadLineProfiles();
      } else {
        setError(result.message || "Failed to delete line profile");
      }
    } catch {
      setError("Failed to delete line profile");
    } finally {
      setDeletingLine(null);
    }
  };

  // ==================== LOAD DATA ====================

  const loadAllData = async () => {
    if (!selectedOltId) return;
    await Promise.all([loadDbaProfiles(), loadTrafficTables(), loadLineProfiles()]);
  };

  useEffect(() => {
    if (selectedOltId) loadAllData();
    else {
      setProfiles([]);
      setTrafficTables([]);
      setLineProfiles([]);
    }
  }, [selectedOltId]);

  const selectedOlt = olts.find(o => o.id === selectedOltId);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xl bg-[var(--primary)]/10">
            <Database size={20} className="text-[var(--primary)]" />
          </div>
          <div>
            <h1 className="text-lg font-semibold text-[var(--foreground)]">Plan Settings</h1>
            <p className="text-xs text-[var(--muted-foreground)]/60">Manage bandwidth plans: DBA profiles, traffic tables, and line profiles</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={selectedOltId || ""}
            onChange={(e) => setSelectedOltId(parseInt(e.target.value) || null)}
            className="px-3 py-2 rounded-xl border border-[var(--border)] bg-[var(--background)] text-sm text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--ring)]"
          >
            <option value="">Select OLT</option>
            {olts.map(o => (
              <option key={o.id} value={o.id}>{o.name} ({o.host})</option>
            ))}
          </select>
          {selectedOltId && (
            <button onClick={loadAllData} disabled={loadingDba || loadingTraffic || loadingLine} className="p-2 rounded-xl border border-[var(--border)] hover:bg-[var(--muted)] transition-all disabled:opacity-40">
              <RefreshCw size={14} className={(loadingDba || loadingTraffic || loadingLine) ? "animate-spin" : ""} />
            </button>
          )}
        </div>
      </div>

      {/* OLT Info */}
      {selectedOlt && (
        <div className="flex items-center gap-2 text-xs text-[var(--muted-foreground)]/60">
          <span className="font-medium">{selectedOlt.name}</span>
          <span>({selectedOlt.host})</span>
          <span className={`px-1.5 py-0.5 rounded text-[9px] font-medium ${selectedOlt.connection_type === "ssh" ? "text-blue-400 bg-blue-500/10" : "text-amber-400 bg-amber-500/10"}`}>
            {selectedOlt.connection_type.toUpperCase()}
          </span>
        </div>
      )}

      {/* Error */}
      {error && (
        <div className="px-3 py-2 rounded-xl bg-red-500/10 border border-red-500/20 text-xs text-red-400">
          {error}
        </div>
      )}

      {/* Tabs */}
      {selectedOltId && (
        <div className="flex gap-1 p-1 rounded-xl bg-[var(--muted)]/50 border border-[var(--border)]">
          {[
            { key: "dba", label: "DBA Profiles", icon: Database },
            { key: "traffic", label: "Traffic Tables", icon: ArrowUpDown },
            { key: "line", label: "Line Profiles", icon: Link2 },
          ].map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              onClick={() => setActiveTab(key as TabType)}
              className={`flex-1 flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-xs font-medium transition-all ${
                activeTab === key
                  ? "bg-[var(--background)] text-[var(--foreground)] shadow-sm"
                  : "text-[var(--muted-foreground)]/60 hover:text-[var(--foreground)]"
              }`}
            >
              <Icon size={14} />
              {label}
            </button>
          ))}
        </div>
      )}

      {/* DBA Profiles Tab */}
      {activeTab === "dba" && selectedOltId && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-medium text-[var(--foreground)]">DBA Profiles</h2>
            <button onClick={() => setShowAddDba(true)} className="px-3 py-1.5 rounded-lg bg-[var(--primary)] text-white text-xs font-medium hover:opacity-90 transition-all flex items-center gap-1.5">
              <Plus size={12} /> Add DBA
            </button>
          </div>

          {loadingDba ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 size={16} className="animate-spin text-[var(--primary)]" />
              <span className="ml-2 text-xs text-[var(--muted-foreground)]">Loading DBA profiles...</span>
            </div>
          ) : profiles.length > 0 ? (
            <div className="rounded-xl border border-[var(--border)] overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-[var(--muted)]/50 border-b border-[var(--border)]">
                    <th className="px-4 py-2.5 text-left text-[10px] uppercase tracking-wider text-[var(--muted-foreground)]/70 font-medium">ID</th>
                    <th className="px-4 py-2.5 text-left text-[10px] uppercase tracking-wider text-[var(--muted-foreground)]/70 font-medium">Name</th>
                    <th className="px-4 py-2.5 text-left text-[10px] uppercase tracking-wider text-[var(--muted-foreground)]/70 font-medium">Type</th>
                    <th className="px-4 py-2.5 text-left text-[10px] uppercase tracking-wider text-[var(--muted-foreground)]/70 font-medium">Assure</th>
                    <th className="px-4 py-2.5 text-left text-[10px] uppercase tracking-wider text-[var(--muted-foreground)]/70 font-medium">Max</th>
                    <th className="px-4 py-2.5 text-right text-[10px] uppercase tracking-wider text-[var(--muted-foreground)]/70 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {profiles.map((p, i) => (
                    <motion.tr
                      key={p.id}
                      initial={{ opacity: 0, y: 5 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.05 }}
                      className="border-b border-[var(--border)] last:border-0 hover:bg-[var(--muted)]/30"
                    >
                      <td className="px-4 py-2.5 font-mono text-xs">{p.id}</td>
                      <td className="px-4 py-2.5 font-medium text-xs">{p.name}</td>
                      <td className="px-4 py-2.5 text-xs">
                        <span className="px-1.5 py-0.5 rounded bg-[var(--primary)]/10 text-[var(--primary)]">
                          {p.type}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 font-mono text-xs">{p.assure}</td>
                      <td className="px-4 py-2.5 font-mono text-xs">{p.max}</td>
                      <td className="px-4 py-2.5 text-right">
                        {p.id !== 0 && (
                          <button
                            onClick={() => handleDeleteDba(p.name)}
                            disabled={deletingDba === p.name}
                            className="p-1.5 rounded-lg hover:bg-red-500/10 text-[var(--muted-foreground)]/50 hover:text-red-400 transition-all disabled:opacity-40"
                          >
                            {deletingDba === p.name ? <Loader2 size={12} className="animate-spin" /> : <Trash2 size={12} />}
                          </button>
                        )}
                      </td>
                    </motion.tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="text-center py-8 text-xs text-[var(--muted-foreground)]/50">
              No DBA profiles found. Add one to get started.
            </div>
          )}
        </div>
      )}

      {/* Traffic Tables Tab */}
      {activeTab === "traffic" && selectedOltId && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-medium text-[var(--foreground)]">Traffic Tables</h2>
            <button onClick={() => setShowAddTraffic(true)} className="px-3 py-1.5 rounded-lg bg-[var(--primary)] text-white text-xs font-medium hover:opacity-90 transition-all flex items-center gap-1.5">
              <Plus size={12} /> Add Traffic Table
            </button>
          </div>

          {loadingTraffic ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 size={16} className="animate-spin text-[var(--primary)]" />
              <span className="ml-2 text-xs text-[var(--muted-foreground)]">Loading traffic tables...</span>
            </div>
          ) : trafficTables.length > 0 ? (
            <div className="rounded-xl border border-[var(--border)] overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-[var(--muted)]/50 border-b border-[var(--border)]">
                    <th className="px-4 py-2.5 text-left text-[10px] uppercase tracking-wider text-[var(--muted-foreground)]/70 font-medium">Index</th>
                    <th className="px-4 py-2.5 text-left text-[10px] uppercase tracking-wider text-[var(--muted-foreground)]/70 font-medium">Name</th>
                    <th className="px-4 py-2.5 text-left text-[10px] uppercase tracking-wider text-[var(--muted-foreground)]/70 font-medium">CIR (kbps)</th>
                    <th className="px-4 py-2.5 text-left text-[10px] uppercase tracking-wider text-[var(--muted-foreground)]/70 font-medium">PIR (kbps)</th>
                    <th className="px-4 py-2.5 text-right text-[10px] uppercase tracking-wider text-[var(--muted-foreground)]/70 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {trafficTables.map((t, i) => (
                    <motion.tr
                      key={t.index}
                      initial={{ opacity: 0, y: 5 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.05 }}
                      className="border-b border-[var(--border)] last:border-0 hover:bg-[var(--muted)]/30"
                    >
                      <td className="px-4 py-2.5 font-mono text-xs">{t.index}</td>
                      <td className="px-4 py-2.5 font-medium text-xs">{t.name}</td>
                      <td className="px-4 py-2.5 font-mono text-xs">{t.cir}</td>
                      <td className="px-4 py-2.5 font-mono text-xs">{t.pir}</td>
                      <td className="px-4 py-2.5 text-right">
                        <button
                          onClick={() => handleDeleteTraffic(t.index)}
                          disabled={deletingTraffic === t.index}
                          className="p-1.5 rounded-lg hover:bg-red-500/10 text-[var(--muted-foreground)]/50 hover:text-red-400 transition-all disabled:opacity-40"
                        >
                          {deletingTraffic === t.index ? <Loader2 size={12} className="animate-spin" /> : <Trash2 size={12} />}
                        </button>
                      </td>
                    </motion.tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="text-center py-8 text-xs text-[var(--muted-foreground)]/50">
              No traffic tables found. Add one to get started.
            </div>
          )}
        </div>
      )}

      {/* Line Profiles Tab */}
      {activeTab === "line" && selectedOltId && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-medium text-[var(--foreground)]">Line Profiles</h2>
            <button onClick={() => setShowAddLine(true)} className="px-3 py-1.5 rounded-lg bg-[var(--primary)] text-white text-xs font-medium hover:opacity-90 transition-all flex items-center gap-1.5">
              <Plus size={12} /> Add Line Profile
            </button>
          </div>

          {loadingLine ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 size={16} className="animate-spin text-[var(--primary)]" />
              <span className="ml-2 text-xs text-[var(--muted-foreground)]">Loading line profiles...</span>
            </div>
          ) : lineProfiles.length > 0 ? (
            <div className="rounded-xl border border-[var(--border)] overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-[var(--muted)]/50 border-b border-[var(--border)]">
                    <th className="px-4 py-2.5 text-left text-[10px] uppercase tracking-wider text-[var(--muted-foreground)]/70 font-medium">ID</th>
                    <th className="px-4 py-2.5 text-left text-[10px] uppercase tracking-wider text-[var(--muted-foreground)]/70 font-medium">Name</th>
                    <th className="px-4 py-2.5 text-right text-[10px] uppercase tracking-wider text-[var(--muted-foreground)]/70 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {lineProfiles.map((lp, i) => (
                    <motion.tr
                      key={lp.id}
                      initial={{ opacity: 0, y: 5 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.05 }}
                      className="border-b border-[var(--border)] last:border-0 hover:bg-[var(--muted)]/30"
                    >
                      <td className="px-4 py-2.5 font-mono text-xs">{lp.id}</td>
                      <td className="px-4 py-2.5 font-medium text-xs">{lp.name}</td>
                      <td className="px-4 py-2.5 text-right">
                        <button
                          onClick={() => handleDeleteLine(lp.name)}
                          disabled={deletingLine === lp.name}
                          className="p-1.5 rounded-lg hover:bg-red-500/10 text-[var(--muted-foreground)]/50 hover:text-red-400 transition-all disabled:opacity-40"
                        >
                          {deletingLine === lp.name ? <Loader2 size={12} className="animate-spin" /> : <Trash2 size={12} />}
                        </button>
                      </td>
                    </motion.tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="text-center py-8 text-xs text-[var(--muted-foreground)]/50">
              No line profiles found. Add one to get started.
            </div>
          )}
        </div>
      )}

      {/* No OLT Selected */}
      {!selectedOltId && (
        <div className="text-center py-12 text-sm text-[var(--muted-foreground)]/50">
          Select an OLT to manage bandwidth profiles
        </div>
      )}

      {/* ==================== MODALS ==================== */}

      {/* Add DBA Profile Modal */}
      {showAddDba && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm" onClick={() => setShowAddDba(false)}>
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="w-full max-w-md mx-4 rounded-2xl border border-[var(--border)] bg-[var(--card)] shadow-2xl p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[var(--foreground)]">Add DBA Profile</h2>
              <button onClick={() => setShowAddDba(false)} className="p-1 rounded-lg hover:bg-[var(--muted)] text-[var(--muted-foreground)]">
                <X size={14} />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="text-[10px] uppercase tracking-wider text-[var(--muted-foreground)]/70 font-medium">Profile Name *</label>
                <input
                  value={newDba.name}
                  onChange={(e) => setNewDba({ ...newDba, name: e.target.value })}
                  placeholder="e.g. 50M_INTERNET"
                  className="mt-1 w-full px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--background)] text-sm text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--ring)]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] uppercase tracking-wider text-[var(--muted-foreground)]/70 font-medium">Assure (Mbps)</label>
                  <input
                    type="number"
                    value={newDba.assure_mbps}
                    onChange={(e) => setNewDba({ ...newDba, assure_mbps: e.target.value })}
                    min="1"
                    className="mt-1 w-full px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--background)] text-sm text-[var(--foreground)] font-mono focus:outline-none focus:ring-2 focus:ring-[var(--ring)]"
                  />
                </div>
                <div>
                  <label className="text-[10px] uppercase tracking-wider text-[var(--muted-foreground)]/70 font-medium">Max (Mbps)</label>
                  <input
                    type="number"
                    value={newDba.max_mbps}
                    onChange={(e) => setNewDba({ ...newDba, max_mbps: e.target.value })}
                    min="1"
                    className="mt-1 w-full px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--background)] text-sm text-[var(--foreground)] font-mono focus:outline-none focus:ring-2 focus:ring-[var(--ring)]"
                  />
                </div>
              </div>
            </div>
            <div className="flex gap-2 pt-2">
              <button onClick={() => setShowAddDba(false)} className="flex-1 px-4 py-2.5 rounded-xl border border-[var(--border)] text-sm text-[var(--muted-foreground)] hover:bg-[var(--muted)] transition-all">
                Cancel
              </button>
              <button
                onClick={handleCreateDba}
                disabled={creatingDba || !newDba.name.trim()}
                className="flex-1 px-4 py-2.5 rounded-xl bg-[var(--primary)] text-white text-sm font-medium hover:opacity-90 disabled:opacity-30 transition-all flex items-center justify-center gap-1.5"
              >
                {creatingDba ? <Loader2 size={12} className="animate-spin" /> : <Plus size={12} />}
                Create
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {/* Add Traffic Table Modal */}
      {showAddTraffic && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm" onClick={() => setShowAddTraffic(false)}>
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="w-full max-w-md mx-4 rounded-2xl border border-[var(--border)] bg-[var(--card)] shadow-2xl p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[var(--foreground)]">Add Traffic Table</h2>
              <button onClick={() => setShowAddTraffic(false)} className="p-1 rounded-lg hover:bg-[var(--muted)] text-[var(--muted-foreground)]">
                <X size={14} />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="text-[10px] uppercase tracking-wider text-[var(--muted-foreground)]/70 font-medium">Name *</label>
                <input
                  value={newTraffic.name}
                  onChange={(e) => setNewTraffic({ ...newTraffic, name: e.target.value })}
                  placeholder="e.g. IPOE_50M_DOWN"
                  className="mt-1 w-full px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--background)] text-sm text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--ring)]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] uppercase tracking-wider text-[var(--muted-foreground)]/70 font-medium">CIR (kbps)</label>
                  <input
                    type="number"
                    value={newTraffic.cir}
                    onChange={(e) => setNewTraffic({ ...newTraffic, cir: e.target.value })}
                    min="1"
                    className="mt-1 w-full px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--background)] text-sm text-[var(--foreground)] font-mono focus:outline-none focus:ring-2 focus:ring-[var(--ring)]"
                  />
                </div>
                <div>
                  <label className="text-[10px] uppercase tracking-wider text-[var(--muted-foreground)]/70 font-medium">PIR (kbps)</label>
                  <input
                    type="number"
                    value={newTraffic.pir}
                    onChange={(e) => setNewTraffic({ ...newTraffic, pir: e.target.value })}
                    min="1"
                    className="mt-1 w-full px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--background)] text-sm text-[var(--foreground)] font-mono focus:outline-none focus:ring-2 focus:ring-[var(--ring)]"
                  />
                </div>
              </div>
              <div>
                <label className="text-[10px] uppercase tracking-wider text-[var(--muted-foreground)]/70 font-medium">Index (optional, auto-assign if empty)</label>
                <input
                  type="number"
                  value={newTraffic.index}
                  onChange={(e) => setNewTraffic({ ...newTraffic, index: e.target.value })}
                  placeholder="Auto"
                  className="mt-1 w-full px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--background)] text-sm text-[var(--foreground)] font-mono focus:outline-none focus:ring-2 focus:ring-[var(--ring)]"
                />
              </div>
            </div>
            <div className="flex gap-2 pt-2">
              <button onClick={() => setShowAddTraffic(false)} className="flex-1 px-4 py-2.5 rounded-xl border border-[var(--border)] text-sm text-[var(--muted-foreground)] hover:bg-[var(--muted)] transition-all">
                Cancel
              </button>
              <button
                onClick={handleCreateTraffic}
                disabled={creatingTraffic || !newTraffic.name.trim()}
                className="flex-1 px-4 py-2.5 rounded-xl bg-[var(--primary)] text-white text-sm font-medium hover:opacity-90 disabled:opacity-30 transition-all flex items-center justify-center gap-1.5"
              >
                {creatingTraffic ? <Loader2 size={12} className="animate-spin" /> : <Plus size={12} />}
                Create
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {/* Add Line Profile Modal */}
      {showAddLine && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm" onClick={() => setShowAddLine(false)}>
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="w-full max-w-md mx-4 rounded-2xl border border-[var(--border)] bg-[var(--card)] shadow-2xl p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[var(--foreground)]">Add Line Profile</h2>
              <button onClick={() => setShowAddLine(false)} className="p-1 rounded-lg hover:bg-[var(--muted)] text-[var(--muted-foreground)]">
                <X size={14} />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="text-[10px] uppercase tracking-wider text-[var(--muted-foreground)]/70 font-medium">Profile Name *</label>
                <input
                  value={newLine.name}
                  onChange={(e) => setNewLine({ ...newLine, name: e.target.value })}
                  placeholder="e.g. IPOE_50M_VLAN3073"
                  className="mt-1 w-full px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--background)] text-sm text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--ring)]"
                />
              </div>
              <div>
                <label className="text-[10px] uppercase tracking-wider text-[var(--muted-foreground)]/70 font-medium">DBA Profile ID *</label>
                <select
                  value={newLine.dba_profile_id}
                  onChange={(e) => setNewLine({ ...newLine, dba_profile_id: e.target.value })}
                  className="mt-1 w-full px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--background)] text-sm text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--ring)]"
                >
                  <option value="">Select DBA Profile</option>
                  {profiles.map(p => (
                    <option key={p.id} value={p.id}>ID {p.id} - {p.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[10px] uppercase tracking-wider text-[var(--muted-foreground)]/70 font-medium">VLAN (optional)</label>
                <input
                  type="number"
                  value={newLine.vlan}
                  onChange={(e) => setNewLine({ ...newLine, vlan: e.target.value })}
                  placeholder="e.g. 3073"
                  className="mt-1 w-full px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--background)] text-sm text-[var(--foreground)] font-mono focus:outline-none focus:ring-2 focus:ring-[var(--ring)]"
                />
              </div>
            </div>
            <div className="flex gap-2 pt-2">
              <button onClick={() => setShowAddLine(false)} className="flex-1 px-4 py-2.5 rounded-xl border border-[var(--border)] text-sm text-[var(--muted-foreground)] hover:bg-[var(--muted)] transition-all">
                Cancel
              </button>
              <button
                onClick={handleCreateLine}
                disabled={creatingLine || !newLine.name.trim() || !newLine.dba_profile_id}
                className="flex-1 px-4 py-2.5 rounded-xl bg-[var(--primary)] text-white text-sm font-medium hover:opacity-90 disabled:opacity-30 transition-all flex items-center justify-center gap-1.5"
              >
                {creatingLine ? <Loader2 size={12} className="animate-spin" /> : <Plus size={12} />}
                Create
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}
