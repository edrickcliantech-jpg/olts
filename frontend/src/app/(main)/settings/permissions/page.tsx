"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Shield, Plus, Loader2, Pencil, Trash2, ArrowUpDown, ArrowUp, ArrowDown } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useRouter } from "next/navigation";
import { fetchPermissionsWithStatus, createPermission, updatePermission, deletePermission, fetchScannedFeatures, fetchRoles, bulkDeletePermissions } from "@/services/roles";
import { Modal } from "@/components/ui/Modal";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { CustomSelect } from "@/components/ui/CustomSelect";
import { cn } from "@/lib/utils";
import { useRealtimeSync } from "@/contexts/UpdatesContext";
import type { PermissionData } from "@/types";

export default function PermissionsPage() {
  const { user: currentUser, fullAccess } = useAuth();
  const router = useRouter();
  const [permissions, setPermissions] = useState<PermissionData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Permission modal
  const [showPermModal, setShowPermModal] = useState(false);
  const [editingPerm, setEditingPerm] = useState<PermissionData | null>(null);
  const [permCodename, setPermCodename] = useState("");
  const [permDesc, setPermDesc] = useState("");
  const [permGroup, setPermGroup] = useState("");
  const [savingPerm, setSavingPerm] = useState(false);
  const [confirmPermDelete, setConfirmPermDelete] = useState<number | null>(null);
  const [scannedFeatures, setScannedFeatures] = useState<import("@/services/roles").PermissionDefinition[]>([]);
  const [codenameError, setCodenameError] = useState("");
  const [confirmRemoveAll, setConfirmRemoveAll] = useState(false);
  const [removingAll, setRemovingAll] = useState(false);

  // Pagination
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [sortField, setSortField] = useState<"id" | "group" | "feature_type" | "codename">("id");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");

  function toggleSort(field: "id" | "group" | "feature_type" | "codename") {
    setSortField(field);
    setSortDir((prev) => (sortField === field ? (prev === "asc" ? "desc" : "asc") : "asc"));
  }

  const groupOptions = useMemo(() => {
    const usedGroups = new Set(
      permissions
        .filter((p) => p.group && p.id !== editingPerm?.id)
        .map((p) => p.group as string)
    );
    const availableGroups = new Set<string>();
    scannedFeatures.forEach((f) => {
      if (f.group && !usedGroups.has(f.group)) {
        availableGroups.add(f.group);
      }
    });
    if (permGroup && !usedGroups.has(permGroup)) {
      availableGroups.add(permGroup);
    }
    return Array.from(availableGroups).sort().map((g) => ({ value: g, label: g }));
  }, [permissions, scannedFeatures, permGroup, editingPerm]);

  const isCodenameTaken = useMemo(() => {
    const trimmed = permCodename.trim();
    if (!trimmed) return false;
    return permissions.some((p) => p.codename === trimmed && p.id !== editingPerm?.id);
  }, [permissions, permCodename, editingPerm]);

  const sortedPermissions = useMemo(() => {
    return [...permissions].sort((a, b) => {
      const dir = sortDir === "asc" ? 1 : -1;
      if (sortField === "id") return (a.id - b.id) * dir;
      if (sortField === "group") return (a.group || "").localeCompare(b.group || "") * dir;
      if (sortField === "feature_type") return (a.feature_type || "").localeCompare(b.feature_type || "") * dir;
      return a.codename.localeCompare(b.codename) * dir;
    });
  }, [permissions, sortField, sortDir]);

  const totalPages = Math.max(1, Math.ceil(sortedPermissions.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedPermissions = sortedPermissions.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize
  );
  const showingStart = sortedPermissions.length === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const showingEnd = Math.min(safePage * pageSize, sortedPermissions.length);

  useEffect(() => {
    setPage(1);
  }, [permissions]);

  const isAdmin = currentUser?.role === "admin" || fullAccess;

  useEffect(() => {
    if (currentUser && !isAdmin) router.replace("/settings");
  }, [currentUser, isAdmin, router]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [p, scanned] = await Promise.all([
        fetchPermissionsWithStatus(),
        fetchScannedFeatures(),
      ]);
      setPermissions(p);
      setScannedFeatures(scanned);
    } catch {
      setError("Failed to load permissions");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!currentUser) return;
    if (!isAdmin) { setLoading(false); return; }
    loadData();
  }, [currentUser, isAdmin, loadData]);

  useRealtimeSync((event) => {
    if (event === "permissions:changed" || event === "scanned_features:changed") {
      loadData();
    }
  });

  function openEditPerm(perm: PermissionData) {
    setEditingPerm(perm);
    setPermCodename(perm.codename);
    setPermDesc(perm.description || "");
    setPermGroup(perm.group || groupOptions[0]?.value || "");
    setCodenameError("");
    setShowPermModal(true);
  }

  function openCreatePerm() {
    setEditingPerm(null);
    setPermCodename("");
    setPermDesc("");
    setPermGroup(groupOptions[0]?.value || "");
    setCodenameError("");
    setShowPermModal(true);
  }

  async function handleSavePerm() {
    if (!permCodename.trim()) return;
    if (isCodenameTaken) {
      setCodenameError("This codename already exists");
      return;
    }
    if (!permGroup.trim()) {
      setError("Please select a group");
      return;
    }
    setSavingPerm(true);
    setCodenameError("");
    try {
      if (editingPerm) {
        await updatePermission(editingPerm.id, { codename: permCodename.trim(), description: permDesc.trim() || undefined, group: permGroup });
      } else {
        await createPermission({ codename: permCodename.trim(), description: permDesc.trim() || undefined, group: permGroup });
      }
      setShowPermModal(false);
      setEditingPerm(null);
      setPermCodename("");
      setPermDesc("");
      setPermGroup("");
      setCodenameError("");
      loadData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to save permission");
    } finally {
      setSavingPerm(false);
    }
  }

  async function handleDeletePerm(permId: number) {
    try {
      await deletePermission(permId);
      loadData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to delete permission");
    } finally {
      setConfirmPermDelete(null);
    }
  }

  async function handleRemoveAll() {
    setRemovingAll(true);
    setError("");
    try {
      const roles = await fetchRoles();
      const assignedCodenames = new Set<string>();
      roles.forEach((r) => r.permissions.forEach((p) => assignedCodenames.add(p)));
      await bulkDeletePermissions(Array.from(assignedCodenames));
      setConfirmRemoveAll(false);
      loadData();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(msg || "Failed to remove permissions");
    } finally {
      setRemovingAll(false);
    }
  }

  if (!currentUser) return null;

  if (!isAdmin) {
    return (
      <div className="flex items-center gap-2 py-8 text-xs text-[var(--muted-foreground)]/70 justify-center">
        <span>Only administrators can manage permissions.</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {error && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-400">{error}</div>
      )}

      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
        className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-6 glass"
      >
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-[var(--primary)]/10 flex items-center justify-center">
              <Shield size={16} className="text-[var(--primary)]" />
            </div>
            <div>
              <h1 className="text-sm font-semibold text-[var(--foreground)]">Permissions</h1>
              <p className="text-[10px] text-[var(--muted-foreground)]/50">Manage permission definitions</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => setConfirmRemoveAll(true)}
              className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-red-500/30 text-[10px] text-red-400 font-medium hover:bg-red-500/10 transition-all"
            >
              <Trash2 size={12} />
              Remove All
            </button>
            <button onClick={openCreatePerm}
              className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[var(--primary)] text-[10px] text-white font-medium hover:opacity-90 transition-all"
            >
              <Plus size={12} />
              Permission
            </button>
          </div>
        </div>

        {loading ? (
          <div className="overflow-x-auto animate-pulse">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-[var(--border)] text-[10px] uppercase tracking-wider text-[var(--muted-foreground)]/60">
                    <th className="text-left py-2.5 px-2 font-medium">ID</th>
                    <th className="text-left py-2.5 px-2 font-medium">Codename</th>
                    <th className="text-left py-2.5 px-2 font-medium">Description</th>
                    <th className="text-left py-2.5 px-2 font-medium">Group</th>
                    <th className="text-left py-2.5 px-2 font-medium">Status</th>
                    <th className="text-right py-2.5 px-2 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {[1, 2, 3, 4, 5].map((i) => (
                    <tr key={i} className="border-b border-[var(--border)]/50 last:border-0">
                      <td className="py-3 px-2"><div className="h-3 w-6 rounded bg-[var(--border)]/30" /></td>
                      <td className="py-3 px-2"><div className="h-3 w-28 rounded bg-[var(--border)]/30" /></td>
                      <td className="py-3 px-2"><div className="h-3 w-40 rounded bg-[var(--border)]/30" /></td>
                      <td className="py-3 px-2"><div className="h-3 w-20 rounded bg-[var(--border)]/30" /></td>
                      <td className="py-3 px-2"><div className="h-4 w-12 rounded bg-[var(--border)]/30" /></td>
                      <td className="py-3 px-2"><div className="h-3 w-14 rounded bg-[var(--border)]/30 ml-auto" /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
          </div>
        ) : permissions.length === 0 ? (
          <div className="py-8 text-xs text-center text-[var(--muted-foreground)]/70">No permissions defined.</div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-[var(--border)] text-[10px] uppercase tracking-wider text-[var(--muted-foreground)]/60">
                    <th className="text-left py-2.5 px-2 font-medium">
                      <button onClick={() => toggleSort("id")} className="flex items-center gap-1 hover:text-[var(--foreground)] transition-colors">
                        ID
                        {sortField === "id" ? (
                          sortDir === "asc" ? <ArrowUp size={10} /> : <ArrowDown size={10} />
                        ) : (
                          <ArrowUpDown size={10} />
                        )}
                      </button>
                    </th>
                    <th className="text-left py-2.5 px-2 font-medium">
                      <button onClick={() => toggleSort("codename")} className="flex items-center gap-1 hover:text-[var(--foreground)] transition-colors">
                        Codename
                        {sortField === "codename" ? (
                          sortDir === "asc" ? <ArrowUp size={10} /> : <ArrowDown size={10} />
                        ) : (
                          <ArrowUpDown size={10} />
                        )}
                      </button>
                    </th>
                    <th className="text-left py-2.5 px-2 font-medium">Description</th>
                    <th className="text-left py-2.5 px-2 font-medium">
                      <button onClick={() => toggleSort("group")} className="flex items-center gap-1 hover:text-[var(--foreground)] transition-colors">
                        Group
                        {sortField === "group" ? (
                          sortDir === "asc" ? <ArrowUp size={10} /> : <ArrowDown size={10} />
                        ) : (
                          <ArrowUpDown size={10} />
                        )}
                      </button>
                    </th>
                    <th className="text-left py-2.5 px-2 font-medium">
                      <button onClick={() => toggleSort("feature_type")} className="flex items-center gap-1 hover:text-[var(--foreground)] transition-colors">
                        Status
                        {sortField === "feature_type" ? (
                          sortDir === "asc" ? <ArrowUp size={10} /> : <ArrowDown size={10} />
                        ) : (
                          <ArrowUpDown size={10} />
                        )}
                      </button>
                    </th>
                    <th className="text-right py-2.5 px-2 font-medium">Actions</th>
                  </tr>
                </thead>
                <AnimatePresence mode="wait">
                  <motion.tbody
                    key={`${sortField}-${sortDir}`}
                    initial={{ opacity: 0, y: -30 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -30 }}
                    transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
                  >
                    {paginatedPermissions.map((p) => (
                      <tr key={p.id} className="border-b border-[var(--border)]/50 last:border-0 hover:bg-[var(--muted)]/30 transition-colors">
                        <td className="py-3 px-2 text-[var(--muted-foreground)]">{p.id}</td>
                        <td className="py-3 px-2 font-mono text-[10px] text-[var(--foreground)]">{p.codename}</td>
                        <td className="py-3 px-2 text-[var(--muted-foreground)]">{p.description || "\u2014"}</td>
                        <td className="py-3 px-2 text-[var(--muted-foreground)]">{p.group || "\u2014"}</td>
                      <td className="py-3 px-2">
                        {p.feature_type === "route" || p.feature_type === "backend" ? (
                          <span className="text-[9px] text-blue-400/70 border border-blue-500/20 bg-blue-500/10 rounded px-1.5 py-0.5">Route</span>
                        ) : p.feature_type === "button" ? (
                          <span className="text-[9px] text-purple-400/70 border border-purple-500/20 bg-purple-500/10 rounded px-1.5 py-0.5">Button</span>
                        ) : (
                          <span className="text-[9px] text-[var(--muted-foreground)]/50 border border-[var(--border)] rounded px-1.5 py-0.5">Manual</span>
                        )}
                      </td>
                        <td className="py-3 px-2 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              onClick={() => openEditPerm(p)}
                              className="p-1.5 rounded-lg hover:bg-[var(--muted)] text-[var(--primary)]/60 hover:text-[var(--primary)] transition-all"
                              title="Edit permission"
                            >
                              <Pencil size={14} />
                            </button>
                            <button
                              onClick={() => setConfirmPermDelete(p.id)}
                              className="p-1.5 rounded-lg hover:bg-[var(--muted)] text-red-400/60 hover:text-red-400 transition-all"
                              title="Delete permission"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </motion.tbody>
                </AnimatePresence>
              </table>
            </div>

            {sortedPermissions.length > 0 && (
              <div className="flex items-center justify-between mt-4 pt-3 border-t border-[var(--border)]/50">
                <span className="text-[10px] text-[var(--muted-foreground)]/70">
                  Showing {showingStart}–{showingEnd} of {sortedPermissions.length} permissions
                </span>
                <div className="flex items-center gap-2">
                  <select
                    value={pageSize}
                    onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }}
                    className="text-[10px] px-2 py-1 rounded-lg border border-[var(--border)] bg-[var(--background)] text-[var(--foreground)] focus:outline-none"
                  >
                    <option value={10}>10</option>
                    <option value={25}>25</option>
                    <option value={50}>50</option>
                  </select>
                  <button
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={safePage <= 1}
                    className="px-2.5 py-1 rounded-lg border border-[var(--border)] text-[10px] text-[var(--foreground)] hover:bg-[var(--muted)] disabled:opacity-30 disabled:cursor-not-allowed transition-all"
                  >
                    Previous
                  </button>
                  <button
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    disabled={safePage >= totalPages}
                    className="px-2.5 py-1 rounded-lg border border-[var(--border)] text-[10px] text-[var(--foreground)] hover:bg-[var(--muted)] disabled:opacity-30 disabled:cursor-not-allowed transition-all"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </motion.div>

      {/* Permission Modal */}
      <Modal
        open={showPermModal}
        onClose={() => { setShowPermModal(false); setEditingPerm(null); setCodenameError(""); }}
        title={editingPerm ? "Edit Permission" : "New Permission"}
        size="sm"
      >
        <div className="space-y-4">
          <div>
            <label className="text-[10px] uppercase tracking-wider text-[var(--muted-foreground)]/70 font-medium">Codename</label>
            <input value={permCodename}
              onChange={(e) => { setPermCodename(e.target.value); setCodenameError(""); }}
              placeholder="e.g. manage_orders"
              className={cn(
                "mt-1 w-full px-3 py-2.5 rounded-xl border bg-[var(--background)] text-sm text-[var(--foreground)] placeholder:text-[var(--muted-foreground)]/40 focus:outline-none focus:ring-2 focus:ring-[var(--ring)] transition-all",
                isCodenameTaken ? "border-red-500/50 focus:border-red-500" : "border-[var(--border)]"
              )}
            />
            {isCodenameTaken && (
              <p className="mt-1 text-[10px] text-red-400">This codename already exists</p>
            )}
          </div>
          <div>
            <label className="text-[10px] uppercase tracking-wider text-[var(--muted-foreground)]/70 font-medium">Description</label>
            <input value={permDesc}
              onChange={(e) => setPermDesc(e.target.value)}
              placeholder="What does this permission allow?"
              className="mt-1 w-full px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--background)] text-sm text-[var(--foreground)] placeholder:text-[var(--muted-foreground)]/40 focus:outline-none focus:ring-2 focus:ring-[var(--ring)] transition-all"
            />
          </div>
          <div>
            <label className="text-[10px] uppercase tracking-wider text-[var(--muted-foreground)]/70 font-medium">Group</label>
            <CustomSelect
              value={permGroup}
              onChange={setPermGroup}
              options={groupOptions}
            />
          </div>
          <div className="flex gap-3 pt-2">
            <button onClick={() => { setShowPermModal(false); setEditingPerm(null); setCodenameError(""); }}
              className="flex-1 px-4 py-2.5 rounded-xl border border-emerald-500/30 text-sm text-emerald-400 hover:bg-emerald-500/10 transition-all"
            >Cancel</button>
            <button onClick={handleSavePerm}
              disabled={savingPerm || !permCodename.trim() || isCodenameTaken}
              className="flex-1 px-4 py-2.5 rounded-xl bg-[var(--primary)] text-sm text-white font-medium hover:opacity-90 disabled:opacity-30 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-1.5"
            >
              {savingPerm ? <Loader2 size={14} className="animate-spin" /> : null}
              {savingPerm ? "Saving..." : editingPerm ? "Save" : "Create"}
            </button>
          </div>
        </div>
      </Modal>

      {/* Delete Permission Confirmation */}
      <ConfirmDialog
        open={confirmPermDelete !== null}
        onClose={() => setConfirmPermDelete(null)}
        onConfirm={() => confirmPermDelete !== null && handleDeletePerm(confirmPermDelete)}
        title="Delete Permission"
        message="Are you sure you want to delete this permission? This action cannot be undone."
      />

      {/* Remove All Permissions Confirmation */}
      <ConfirmDialog
        open={confirmRemoveAll}
        onClose={() => setConfirmRemoveAll(false)}
        onConfirm={handleRemoveAll}
        title="Remove All Unused Permissions"
        message="Remove all permissions not used by any role? Permissions assigned to roles will be kept."
        confirmLabel={removingAll ? "Removing..." : "Remove All"}
        loading={removingAll}
      />
    </div>
  );
}
