"use client";

import { useState, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import { Shield, Plus, Loader2, Pencil, Trash2, Check } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useRouter } from "next/navigation";
import { fetchRoles, createRole, updateRole, deleteRole, fetchPermissions, setRolePermissions } from "@/services/roles";
import { Modal } from "@/components/ui/Modal";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useRealtimeSync } from "@/contexts/UpdatesContext";
import type { RoleData, PermissionData } from "@/types";

export default function AuthorizationPage() {
  const { user: currentUser, fullAccess } = useAuth();
  const router = useRouter();
  const [roles, setRoles] = useState<RoleData[]>([]);
  const [permissions, setPermissions] = useState<PermissionData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Role modal
  const [showRoleModal, setShowRoleModal] = useState(false);
  const [editingRole, setEditingRole] = useState<RoleData | null>(null);
  const [roleName, setRoleName] = useState("");
  const [roleDesc, setRoleDesc] = useState("");
  const [selectedPerms, setSelectedPerms] = useState<string[]>([]);
  const [roleFullAccess, setRoleFullAccess] = useState(false);
  const [savingRole, setSavingRole] = useState(false);

  const togglePerm = (codename: string) => {
    setSelectedPerms((prev) =>
      prev.includes(codename) ? prev.filter((c) => c !== codename) : [...prev, codename]
    );
  };

  // Delete confirmations
  const [confirmRoleDelete, setConfirmRoleDelete] = useState<number | null>(null);

  const isAdmin = currentUser?.role === "admin" || fullAccess;

  useEffect(() => {
    if (currentUser && !isAdmin) router.replace("/settings");
  }, [currentUser, isAdmin, router]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [r, p] = await Promise.all([fetchRoles(), fetchPermissions()]);
      setRoles(r);
      setPermissions(p);
    } catch {
      setError("Failed to load data");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!currentUser) return;
    if (!isAdmin) return;
    loadData();
  }, [currentUser, isAdmin, loadData]);

  useRealtimeSync((event) => {
    if (event === "roles:changed" || event === "permissions:changed") {
      loadData();
    }
  });

  function openCreateRole() {
    setEditingRole(null);
    setRoleName("");
    setRoleDesc("");
    setSelectedPerms([]);
    setRoleFullAccess(false);
    setShowRoleModal(true);
  }

  function openEditRole(role: RoleData) {
    setEditingRole(role);
    setRoleName(role.name);
    setRoleDesc(role.description || "");
    setSelectedPerms([...role.permissions]);
    setRoleFullAccess(role.full_access);
    setShowRoleModal(true);
  }

  async function handleSaveRole() {
    if (!roleName.trim()) return;
    setSavingRole(true);
    setError("");
    try {
      if (editingRole) {
        const nameChanged = roleName.trim() !== editingRole.name;
        const descChanged = (roleDesc.trim() || undefined) !== (editingRole.description || undefined);
        const fullAccessChanged = roleFullAccess !== editingRole.full_access;

        if (nameChanged || descChanged || fullAccessChanged) {
          await updateRole(editingRole.id, { name: roleName.trim(), description: roleDesc.trim() || undefined, full_access: roleFullAccess });
        }

        if (roleFullAccess) {
          if (editingRole.permissions.length > 0) {
            await setRolePermissions(editingRole.id, []);
          }
        } else {
          const permsChanged = JSON.stringify([...selectedPerms].sort()) !== JSON.stringify([...editingRole.permissions].sort());
          if (permsChanged) {
            await setRolePermissions(editingRole.id, selectedPerms);
          }
        }
      } else {
        const newRole = await createRole({ name: roleName.trim(), description: roleDesc.trim() || undefined, full_access: roleFullAccess });
        if (!roleFullAccess && selectedPerms.length > 0) {
          await setRolePermissions(newRole.id, selectedPerms);
        }
      }
      setShowRoleModal(false);
      loadData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to save role");
    } finally {
      setSavingRole(false);
    }
  }

  async function handleDeleteRole(roleId: number) {
    try {
      await deleteRole(roleId);
      loadData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to delete role");
    } finally {
      setConfirmRoleDelete(null);
    }
  }

  if (!currentUser) return null;

  if (!isAdmin) {
    return (
      <div className="flex items-center gap-2 py-8 text-xs text-[var(--muted-foreground)]/70 justify-center">
        <span>Only administrators can manage authorization.</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {error && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-400">{error}</div>
      )}

      {/* Roles Section */}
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
              <h1 className="text-sm font-semibold text-[var(--foreground)]">Authorization</h1>
              <p className="text-[10px] text-[var(--muted-foreground)]/50">Manage roles and permissions</p>
            </div>
          </div>
          <div className="flex gap-2">
            <button onClick={openCreateRole}
              className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[var(--primary)] text-[10px] text-white font-medium hover:opacity-90 transition-all"
            >
              <Plus size={12} />
              Role
            </button>
          </div>
        </div>

        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="rounded-xl border border-[var(--border)]/50 bg-[var(--background)] p-4 animate-pulse">
                <div className="flex items-start justify-between">
                  <div className="space-y-2">
                    <div className="h-4 w-24 rounded bg-[var(--border)]/50" />
                    <div className="h-3 w-48 rounded bg-[var(--border)]/30" />
                  </div>
                  <div className="flex gap-1">
                    <div className="h-7 w-7 rounded-lg bg-[var(--border)]/30" />
                    <div className="h-7 w-7 rounded-lg bg-[var(--border)]/30" />
                  </div>
                </div>
                <div className="flex gap-1.5 mt-3">
                  <div className="h-5 w-16 rounded-full bg-[var(--border)]/30" />
                  <div className="h-5 w-20 rounded-full bg-[var(--border)]/30" />
                  <div className="h-5 w-14 rounded-full bg-[var(--border)]/30" />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <>
          <div className="space-y-3">
            {roles.map((role, i) => (
              <motion.div
                key={role.id}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.03, duration: 0.2 }}
                className="rounded-xl border border-[var(--border)]/50 bg-[var(--background)] p-4"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-[var(--foreground)] capitalize">{role.name}</span>
                      {role.is_system && (
                        <span className="text-[9px] text-[var(--muted-foreground)]/50 border border-[var(--border)] rounded px-1.5 py-0.5">System</span>
                      )}
                      {role.full_access && (
                        <span className="text-[9px] text-emerald-400 border border-emerald-400/30 bg-emerald-400/10 rounded px-1.5 py-0.5">Full Access</span>
                      )}
                    </div>
                    {role.description && (
                      <p className="text-[11px] text-[var(--muted-foreground)]/70 mt-0.5">{role.description}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {!role.is_system && (
                      <>
                        <button onClick={() => openEditRole(role)}
                          className="p-1.5 rounded-lg hover:bg-[var(--muted)] text-[var(--primary)]/60 hover:text-[var(--primary)] transition-all"
                          title="Edit role"
                        >
                          <Pencil size={14} />
                        </button>
                        <button onClick={() => setConfirmRoleDelete(role.id)}
                          className="p-1.5 rounded-lg hover:bg-[var(--muted)] text-red-400/60 hover:text-red-400 transition-all"
                          title="Delete role"
                        >
                          <Trash2 size={14} />
                        </button>
                      </>
                    )}
                  </div>
                </div>
                {!role.full_access && role.permissions.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-3">
                    {role.permissions.map((p) => (
                      <span key={p} className="text-[10px] px-2 py-0.5 rounded-full bg-[var(--primary)]/10 text-[var(--primary)] border border-[var(--primary)]/20">
                        {p}
                      </span>
                    ))}
                  </div>
                )}
              </motion.div>
            ))}
            {roles.length === 0 && (
              <div className="py-8 text-xs text-center text-[var(--muted-foreground)]/70">No roles defined.</div>
            )}
          </div>
          </>
        )}
      </motion.div>

      {/* Role Modal */}
      <Modal
        open={showRoleModal}
        onClose={() => setShowRoleModal(false)}
        title={editingRole ? "Edit Role" : "Create Role"}
        size="md"
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-[10px] uppercase tracking-wider text-[var(--muted-foreground)]/70 font-medium">Name</label>
              <input value={roleName}
                onChange={(e) => setRoleName(e.target.value)}
                className="mt-1 w-full px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--background)] text-sm text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--ring)] transition-all"
              />
            </div>
            <div>
              <label className="text-[10px] uppercase tracking-wider text-[var(--muted-foreground)]/70 font-medium">Description</label>
              <input value={roleDesc}
                onChange={(e) => setRoleDesc(e.target.value)}
                className="mt-1 w-full px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--background)] text-sm text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--ring)] transition-all"
              />
            </div>
          </div>
          <div className="flex items-start justify-between py-2 gap-3">
            <div>
              <label className="text-[10px] uppercase tracking-wider text-[var(--muted-foreground)]/70 font-medium">Full Access</label>
              <p className="text-[9px] text-[var(--muted-foreground)]/50 mt-0.5">Bypasses all permission checks</p>
            </div>
            <button
              type="button"
              onClick={() => setRoleFullAccess((v) => !v)}
              className={`relative w-10 h-5 rounded-full transition-colors shrink-0 ${roleFullAccess ? "bg-[var(--primary)]" : "bg-[var(--border)]"}`}
            >
              <span
                className={`absolute top-1 left-1 w-3 h-3 rounded-full bg-white shadow-sm transition-all ${roleFullAccess ? "translate-x-5" : "translate-x-0"}`}
              />
            </button>
          </div>
          <div>
            <label className="text-[10px] uppercase tracking-wider text-[var(--muted-foreground)]/70 font-medium">Permissions</label>
            {roleFullAccess ? (
              <div className="mt-2 text-[11px] text-[var(--muted-foreground)]/60 italic">
                Full Access enabled — all permissions are granted automatically.
              </div>
            ) : (
              <div className="mt-2 space-y-3">
                {Object.entries(
                  permissions.reduce((acc, p) => {
                    const g = p.group || "Other";
                    if (!acc[g]) acc[g] = [];
                    acc[g].push(p);
                    return acc;
                  }, {} as Record<string, PermissionData[]>)
                ).sort(([a], [b]) => a.localeCompare(b)).map(([group, perms]) => (
                  <div key={group}>
                    <h4 className="text-[9px] uppercase tracking-wider text-[var(--muted-foreground)]/40 font-medium mb-1.5">{group}</h4>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                      {perms.map((p) => (
                        <label key={p.id}
                          className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-xs cursor-pointer transition-all ${
                            selectedPerms.includes(p.codename)
                              ? "border-[var(--primary)]/50 bg-[var(--primary)]/10 text-[var(--primary)]"
                              : "border-[var(--border)] hover:bg-[var(--muted)] text-[var(--muted-foreground)]"
                          }`}
                        >
                          <input type="checkbox"
                            checked={selectedPerms.includes(p.codename)}
                            onChange={() => togglePerm(p.codename)}
                            className="sr-only"
                          />
                          {selectedPerms.includes(p.codename) ? <Check size={12} /> : <div className="w-3 h-3" />}
                          <span>{p.codename}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="flex gap-3 pt-2">
            <button onClick={() => setShowRoleModal(false)}
              className="flex-1 px-4 py-2.5 rounded-xl border border-emerald-500/30 text-sm text-emerald-400 hover:bg-emerald-500/10 transition-all"
            >Cancel</button>
            <button onClick={handleSaveRole}
              disabled={savingRole || !roleName.trim()}
              className="flex-1 px-4 py-2.5 rounded-xl bg-[var(--primary)] text-sm text-white font-medium hover:opacity-90 disabled:opacity-30 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-1.5"
            >
              {savingRole ? <Loader2 size={14} className="animate-spin" /> : null}
              {savingRole ? "Saving..." : "Save"}
            </button>
          </div>
        </div>
      </Modal>

      {/* Delete Role Confirmation */}
      <ConfirmDialog
        open={confirmRoleDelete !== null}
        onClose={() => setConfirmRoleDelete(null)}
        onConfirm={() => confirmRoleDelete !== null && handleDeleteRole(confirmRoleDelete)}
        title="Delete Role"
        message="Are you sure you want to delete this role? This action cannot be undone."
      />

    </div>
  );
}
