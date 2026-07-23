"use client";

import { useState, useEffect, useLayoutEffect, useCallback, useMemo, useRef } from "react";
import { Users, Loader2, Plus, Search, Pencil, Trash2, Eye, EyeOff, ArrowUpDown, ArrowUp, ArrowDown } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { usePathname } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { fetchUsers, updateUser, createUser, deleteUser } from "@/services/admin";
import { fetchRoles, fetchPermissions } from "@/services/roles";
import { Modal } from "@/components/ui/Modal";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { CustomSelect } from "@/components/ui/CustomSelect";
import { useRealtimeSync } from "@/contexts/UpdatesContext";
import type { UserProfile, RoleData } from "@/types";

function formatDate(dateStr: string | null | undefined) {
  if (!dateStr) return "—";
  try {
    const d = new Date(dateStr);
    return d.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
  } catch {
    return dateStr;
  }
}

export default function AccountsPage() {
  const { user: currentUser, fullAccess } = useAuth();
  const pathname = usePathname();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [roleOptions, setRoleOptions] = useState<RoleData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("any");

  // Sort
  const [sortField, setSortField] = useState<"id" | "role" | "created_at">("id");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");

  function toggleSort(field: "id" | "role" | "created_at") {
    setSortField(field);
    setSortDir((prev) => (sortField === field ? (prev === "asc" ? "desc" : "asc") : "asc"));
  }

  // Create
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ username: "", password: "", display_name: "", email: "", role: "admin" });
  const [creating, setCreating] = useState(false);
  const [createSuccess, setCreateSuccess] = useState(false);

  // Permissions
  const [allPermissions, setAllPermissions] = useState<{ codename: string; description: string | null }[]>([]);
  const [directPerms, setDirectPerms] = useState<string[]>([]);

  // Edit
  const [editingUser, setEditingUser] = useState<UserProfile | null>(null);
  const [editForm, setEditForm] = useState({ username: "", password: "", display_name: "", email: "", role: "admin" });
  const [saving, setSaving] = useState(false);
  const PAGE_SIZE = 10;
  const [page, setPage] = useState(1);
  const prevFilteredLen = useRef(0);
  const [deleting, setDeleting] = useState<number | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<number | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [editShowPassword, setEditShowPassword] = useState(false);

  const isAdmin = currentUser?.role === "admin" || fullAccess;

  const loadData = useCallback(async () => {
    if (!currentUser) return;
    if (!isAdmin) {
      setLoading(false);
      return;
    }
    const timeout = setTimeout(() => setLoading(false), 5000);
    try {
      const [users, roles] = await Promise.all([fetchUsers(), fetchRoles()]);
      setUsers(users);
      setRoleOptions(roles);
    } catch {
      setError("Failed to load data");
    } finally {
      clearTimeout(timeout);
      setLoading(false);
    }
  }, [currentUser, isAdmin]);

  useLayoutEffect(() => {
    loadData();
  }, [currentUser, pathname, loadData]);

  useRealtimeSync((event) => {
    if (event === "users:changed" || event === "roles:changed") {
      loadData();
    }
  });

  const filteredUsers = useMemo(() => {
    return users
      .filter((u) => {
        const matchesSearch = !search ||
          u.username.toLowerCase().includes(search.toLowerCase()) ||
          (u.display_name?.toLowerCase() || "").includes(search.toLowerCase()) ||
          (u.email?.toLowerCase() || "").includes(search.toLowerCase());
        const matchesRole = roleFilter === "any" || u.role === roleFilter;
        return matchesSearch && matchesRole;
      })
      .sort((a, b) => {
        const dir = sortDir === "asc" ? 1 : -1;
        if (sortField === "id") return (a.id - b.id) * dir;
        if (sortField === "role") return a.role.localeCompare(b.role) * dir;
        const da = a.created_at ? new Date(a.created_at).getTime() : 0;
        const db = b.created_at ? new Date(b.created_at).getTime() : 0;
        return (da - db) * dir;
      });
  }, [users, search, roleFilter, sortField, sortDir]);

  const totalPages = Math.ceil(filteredUsers.length / PAGE_SIZE);
  const paginatedUsers = useMemo(
    () => filteredUsers.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [filteredUsers, page]
  );

  useEffect(() => {
    if (filteredUsers.length !== prevFilteredLen.current) {
      prevFilteredLen.current = filteredUsers.length;
      setPage(1);
    }
  }, [filteredUsers.length]);

  const openEdit = useCallback((u: UserProfile) => {
    setEditingUser(u);
    setEditForm({
      username: u.username,
      password: "",
      display_name: u.display_name || "",
      email: u.email || "",
      role: u.role,
    });
    setSearch("");
    setError(null);
    fetchPermissions()
      .then((perms) => setAllPermissions(perms))
      .catch(() => {});
    setDirectPerms([]);
  }, []);

  const handleEditSave = useCallback(async () => {
    if (!editingUser) return;
    setSaving(true);
    setError(null);
    try {
      const updated = await updateUser(editingUser.id, {
        username: editForm.username.trim() || undefined,
        password: editForm.password || undefined,
        display_name: editForm.display_name.trim() || null,
        email: editForm.email.trim() || null,
        role: editForm.role,
      });
      setUsers((prev) => prev.map((u) => (u.id === editingUser.id ? updated : u)));
      try {
        const { api } = await import("@/services/api");
        await api.put(`/admin/users/${editingUser.id}/permissions`, { permissions: directPerms });
      } catch {
        // non-critical
      }
      setEditingUser(null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to update user");
    } finally {
      setSaving(false);
    }
  }, [editingUser, editForm, directPerms]);

  const handleCreate = useCallback(async () => {
    if (!form.username.trim() || !form.password.trim()) return;
    setCreating(true);
    setError(null);
    try {
      const newUser = await createUser({
        username: form.username.trim(),
        password: form.password,
        display_name: form.display_name.trim() || undefined,
        email: form.email.trim() || undefined,
        role: form.role,
      });
      setUsers((prev) => [...prev, newUser]);
      setCreateSuccess(true);
      setTimeout(() => {
        setShowCreate(false);
        setCreateSuccess(false);
        setForm({ username: "", password: "", display_name: "", email: "", role: "admin" });
      }, 1500);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to create user");
    } finally {
      setCreating(false);
    }
  }, [form]);

  const handleDelete = useCallback(async (userId: number) => {
    setDeleting(userId);
    setError(null);
    try {
      await deleteUser(userId);
      setUsers((prev) => prev.filter((u) => u.id !== userId));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to delete user");
    } finally {
      setDeleting(null);
      setConfirmDelete(null);
    }
  }, []);

  const roleBadge = (role: string) => {
    const base = "px-2 py-0.5 rounded-full text-[10px] font-medium capitalize border";
    if (role === "admin") {
      return `${base} border-[var(--primary)]/30 bg-[var(--primary)]/10 text-[var(--primary)]`;
    }
    return `${base} border-[var(--muted-foreground)]/30 bg-[var(--muted)] text-[var(--muted-foreground)]`;
  };

  const roleSelectOptions = roleOptions.map((r) => ({
    value: r.name,
    label: r.name.charAt(0).toUpperCase() + r.name.slice(1),
  }));

  const filterRoleOptions = useMemo(() => [
    { value: "any", label: "All" },
    ...roleOptions.map((r) => ({ value: r.name, label: r.name.charAt(0).toUpperCase() + r.name.slice(1) })),
  ], [roleOptions]);

  return (
    <>
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
        className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-6 glass"
      >
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-[var(--primary)]/10 flex items-center justify-center">
              <Users size={16} className="text-[var(--primary)]" />
            </div>
            <div>
              <h1 className="text-sm font-semibold text-[var(--foreground)]">Accounts</h1>
              <p className="text-[10px] text-[var(--muted-foreground)]/50">Manage user roles and access</p>
            </div>
          </div>
          {isAdmin && (
            <button
              onClick={() => setShowCreate(!showCreate)}
              className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[var(--primary)] text-[10px] text-white font-medium hover:opacity-90 transition-all"
            >
              <Plus size={12} />
              Add Account
            </button>
          )}
        </div>

        {!isAdmin ? (
          <div className="flex items-center gap-2 py-8 text-xs text-[var(--muted-foreground)]/70 justify-center">
            <span>Only administrators can manage accounts.</span>
          </div>
        ) : loading ? (
          <div className="flex items-center gap-2 py-8 text-xs text-[var(--muted-foreground)]/70 justify-center">
            <Loader2 size={14} className="animate-spin" />
            <span>Loading users...</span>
          </div>
        ) : (
          <>
            {/* Filters */}
            <div className="flex items-center gap-3 mb-4">
              <div className="relative flex-1 max-w-xs">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted-foreground)]/50" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search users..."
                  name="accounts-search-nonce"
                  autoComplete="one-time-code"
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-[var(--border)] bg-[var(--background)] text-sm text-[var(--foreground)] placeholder:text-[var(--muted-foreground)]/40 focus:outline-none focus:ring-2 focus:ring-[var(--ring)] transition-all"
                />
              </div>
              <CustomSelect
                value={roleFilter}
                onChange={setRoleFilter}
                options={filterRoleOptions}
                className="w-32"
              />
              <span className="text-[10px] text-[var(--muted-foreground)]/50">{filteredUsers.length} / {users.length}</span>
            </div>

            {/* Table */}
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
                    <th className="text-left py-2.5 px-2 font-medium">Username</th>
                    <th className="text-left py-2.5 px-2 font-medium">Display Name</th>
                    <th className="text-left py-2.5 px-2 font-medium">Email</th>
                     <th className="text-left py-2.5 px-2 font-medium">
                       <button onClick={() => toggleSort("role")} className="flex items-center gap-1 hover:text-[var(--foreground)] transition-colors">
                         Role
                         {sortField === "role" ? (
                           sortDir === "asc" ? <ArrowUp size={10} /> : <ArrowDown size={10} />
                         ) : (
                           <ArrowUpDown size={10} />
                         )}
                       </button>
                     </th>
                    <th className="text-left py-2.5 px-2 font-medium">
                      <button onClick={() => toggleSort("created_at")} className="flex items-center gap-1 hover:text-[var(--foreground)] transition-colors">
                        Created
                        {sortField === "created_at" ? (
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
                    {paginatedUsers.map((u, i) => (
                      <motion.tr
                        key={u.id}
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: i * 0.03, duration: 0.2 }}
                        className="border-b border-[var(--border)]/50 last:border-0 hover:bg-[var(--muted)]/30 transition-colors"
                      >
                      <td className="py-3 px-2 text-[var(--muted-foreground)] font-mono text-[10px]">{u.id}</td>
                      <td className="py-3 px-2">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-full bg-[var(--primary)]/10 flex items-center justify-center text-[10px] font-semibold text-[var(--primary)] shrink-0">
                            {u.username.charAt(0).toUpperCase()}
                          </div>
                          <span className="text-[var(--foreground)] font-medium">{u.username}</span>
                          {u.id === currentUser?.id && (
                            <span className="text-[9px] text-[var(--muted-foreground)]/50">(you)</span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-2 text-[var(--foreground)]">{u.display_name || "—"}</td>
                      <td className="py-3 px-2 text-[var(--muted-foreground)]">{u.email || "—"}</td>
                      <td className="py-3 px-2"><span className={roleBadge(u.role)}>{u.role}</span></td>
                      <td className="py-3 px-2 text-[var(--muted-foreground)] text-[10px] whitespace-nowrap">
                        {formatDate(u.created_at)}
                      </td>
                      <td className="py-3 px-2 text-right">
                        <div className="flex items-center justify-end gap-1">
                          {u.role !== "admin" && (
                            <button
                              onClick={() => openEdit(u)}
                              className="p-1.5 rounded-lg hover:bg-[var(--muted)] text-[var(--primary)]/60 hover:text-[var(--primary)] transition-all"
                              title="Edit user"
                            >
                              <Pencil size={14} />
                            </button>
                          )}
                          {u.id !== currentUser?.id && (
                            <button
                              onClick={() => setConfirmDelete(u.id)}
                              disabled={deleting === u.id}
                              className="p-1.5 rounded-lg hover:bg-[var(--muted)] text-red-400/60 hover:text-red-400 transition-all disabled:opacity-30"
                              title="Delete user"
                            >
                              {deleting === u.id ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
                            </button>
                          )}
                        </div>
                      </td>
                    </motion.tr>
                  ))}
                  </motion.tbody>
                </AnimatePresence>
              </table>
            </div>

            {filteredUsers.length === 0 && (
              <div className="py-8 text-xs text-center text-[var(--muted-foreground)]/70">
                No users match the current filters.
              </div>
            )}

            {totalPages > 1 && (
              <div className="flex items-center justify-between mt-4 pt-4 border-t border-[var(--border)]">
                <span className="text-[10px] text-[var(--muted-foreground)]/50">
                  Page {page} of {totalPages}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={page <= 1}
                    className="px-2.5 py-1 rounded-lg text-[10px] border border-[var(--border)] text-[var(--muted-foreground)] hover:bg-[var(--muted)] disabled:opacity-30 disabled:cursor-not-allowed transition-all"
                  >
                    Prev
                  </button>
                  {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                    <button
                      key={p}
                      onClick={() => setPage(p)}
                      className={`w-7 h-7 rounded-lg text-[10px] font-medium transition-all ${
                        p === page
                          ? "bg-[var(--primary)] text-white"
                          : "border border-[var(--border)] text-[var(--muted-foreground)] hover:bg-[var(--muted)]"
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                  <button
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    disabled={page >= totalPages}
                    className="px-2.5 py-1 rounded-lg text-[10px] border border-[var(--border)] text-[var(--muted-foreground)] hover:bg-[var(--muted)] disabled:opacity-30 disabled:cursor-not-allowed transition-all"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}

            {error && <p className="mt-3 text-xs text-red-400">{error}</p>}
          </>
        )}
      </motion.div>
    </div>

      {/* Create Account Modal */}
      <Modal
        open={showCreate && isAdmin}
        onClose={() => { if (!createSuccess) { setShowCreate(false); setError(null); } }}
        title="Create Account"
        size="lg"
        disableClose={createSuccess}
      >
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-[10px] uppercase tracking-wider text-[var(--muted-foreground)]/70 font-medium">Username *</label>
              <input value={form.username}
                onChange={(e) => setForm((f) => ({ ...f, username: e.target.value }))}
                className="mt-1 w-full px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--background)] text-sm text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--ring)] transition-all"
              />
            </div>
            <div>
              <label className="text-[10px] uppercase tracking-wider text-[var(--muted-foreground)]/70 font-medium">Password *</label>
              <div className="relative mt-1">
                <input type={showPassword ? "text" : "password"} value={form.password}
                  onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                  className="w-full px-3 py-2.5 pr-10 rounded-xl border border-[var(--border)] bg-[var(--background)] text-sm text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--ring)] transition-all"
                />
                <button type="button" onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[var(--muted-foreground)]/50 hover:text-[var(--muted-foreground)] transition-colors"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>
          </div>
          <div>
            <label className="text-[10px] uppercase tracking-wider text-[var(--muted-foreground)]/70 font-medium">Display Name</label>
            <input value={form.display_name}
              onChange={(e) => setForm((f) => ({ ...f, display_name: e.target.value }))}
              className="mt-1 w-full px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--background)] text-sm text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--ring)] transition-all"
            />
          </div>
          <div>
            <label className="text-[10px] uppercase tracking-wider text-[var(--muted-foreground)]/70 font-medium">Email</label>
            <input value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              className="mt-1 w-full px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--background)] text-sm text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--ring)] transition-all"
            />
          </div>
          <div>
            <label className="text-[10px] uppercase tracking-wider text-[var(--muted-foreground)]/70 font-medium">Role</label>
            <CustomSelect
              value={form.role}
              onChange={(v) => setForm((f) => ({ ...f, role: v }))}
              options={roleSelectOptions}
            />
          </div>
          {createSuccess ? (
            <div className="flex items-center justify-center gap-2 py-4 text-emerald-400 text-sm font-medium">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
              Account created successfully
            </div>
          ) : (
          <div className="flex gap-3 pt-2">
            <button onClick={() => { setShowCreate(false); setError(null); }}
              className="flex-1 px-4 py-2.5 rounded-xl border border-emerald-500/30 text-sm text-emerald-400 hover:bg-emerald-500/10 transition-all"
            >Cancel</button>
            <button onClick={handleCreate}
              disabled={creating || !form.username.trim() || !form.password.trim()}
              className="flex-1 px-4 py-2.5 rounded-xl bg-[var(--primary)] text-sm text-white font-medium hover:opacity-90 disabled:opacity-30 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-1.5"
            >
              {creating ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
              {creating ? "Creating..." : "Create"}
            </button>
          </div>
          )}
        </div>
      </Modal>

      {/* Edit Account Modal */}
      <Modal
        open={!!editingUser && isAdmin}
        onClose={() => setEditingUser(null)}
        title="Edit Account"
        size="lg"
      >
        {/* Read-only info */}
        {editingUser && (
        <div className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-4 mb-6 text-sm">
          <span className="text-[var(--muted-foreground)]/70 text-[10px] uppercase tracking-wider">Created</span>
          <p className="text-[var(--foreground)] font-medium mt-1">{formatDate(editingUser.created_at)}</p>
        </div>
        )}

        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-[10px] uppercase tracking-wider text-[var(--muted-foreground)]/70 font-medium">Username</label>
              <input value={editForm.username}
                onChange={(e) => setEditForm((f) => ({ ...f, username: e.target.value }))}
                autoComplete="off"
                className="mt-1 w-full px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--background)] text-sm text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--ring)] transition-all"
              />
            </div>
            <div>
              <label className="text-[10px] uppercase tracking-wider text-[var(--muted-foreground)]/70 font-medium">New Password</label>
              <div className="relative mt-1">
                <input type={editShowPassword ? "text" : "password"} value={editForm.password} placeholder="Leave blank to keep"
                  onChange={(e) => setEditForm((f) => ({ ...f, password: e.target.value }))}
                  autoComplete="new-password"
                  className="w-full px-3 py-2.5 pr-10 rounded-xl border border-[var(--border)] bg-[var(--background)] text-sm text-[var(--foreground)] placeholder:text-[var(--muted-foreground)]/40 focus:outline-none focus:ring-2 focus:ring-[var(--ring)] transition-all"
                />
                <button type="button" onClick={() => setEditShowPassword((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[var(--muted-foreground)]/50 hover:text-[var(--muted-foreground)] transition-colors"
                >
                  {editShowPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>
            <div>
              <label className="text-[10px] uppercase tracking-wider text-[var(--muted-foreground)]/70 font-medium">Display Name</label>
              <input value={editForm.display_name}
                onChange={(e) => setEditForm((f) => ({ ...f, display_name: e.target.value }))}
                className="mt-1 w-full px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--background)] text-sm text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--ring)] transition-all"
              />
            </div>
            <div>
              <label className="text-[10px] uppercase tracking-wider text-[var(--muted-foreground)]/70 font-medium">Email</label>
              <input value={editForm.email}
                onChange={(e) => setEditForm((f) => ({ ...f, email: e.target.value }))}
                className="mt-1 w-full px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--background)] text-sm text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--ring)] transition-all"
              />
            </div>
          </div>
          <div>
            <label className="text-[10px] uppercase tracking-wider text-[var(--muted-foreground)]/70 font-medium">Role</label>
            <CustomSelect
              value={editForm.role}
              onChange={(v) => setEditForm((f) => ({ ...f, role: v }))}
              options={roleSelectOptions}
            />
          </div>
          {allPermissions.length > 0 && editForm.role !== "admin" && (
            <div>
              <label className="text-[10px] uppercase tracking-wider text-[var(--muted-foreground)]/70 font-medium">Additional Direct Permissions</label>
              <p className="text-[10px] text-[var(--muted-foreground)]/50 mt-0.5 mb-2">Granted on top of role-based permissions</p>
              <div className="grid grid-cols-2 gap-1.5">
                {allPermissions.map((p) => {
                  const checked = directPerms.includes(p.codename);
                  return (
                    <label key={p.codename}
                      onClick={() => setDirectPerms((prev) =>
                        prev.includes(p.codename) ? prev.filter((c) => c !== p.codename) : [...prev, p.codename]
                      )}
                      className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg cursor-pointer text-xs transition-colors ${checked ? "bg-[var(--primary)]/10 text-[var(--primary)]" : "text-[var(--muted-foreground)] hover:bg-[var(--muted)]"}`}
                    >
                      <input type="checkbox" checked={checked} onChange={() => {}}
                        className="accent-[var(--primary)]"
                      />
                      <span className="truncate">{p.codename}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}
          <div className="flex gap-3 pt-2">
            <button onClick={() => setEditingUser(null)}
              className="flex-1 px-4 py-2.5 rounded-xl border border-emerald-500/30 text-sm text-emerald-400 hover:bg-emerald-500/10 transition-all"
            >Back</button>
            <button onClick={handleEditSave}
              disabled={saving}
              className="flex-1 px-4 py-2.5 rounded-xl bg-[var(--primary)] text-sm text-white font-medium hover:opacity-90 disabled:opacity-30 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-1.5"
            >
              {saving ? <Loader2 size={14} className="animate-spin" /> : null}
              {saving ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </div>
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={confirmDelete !== null}
        onClose={() => setConfirmDelete(null)}
        onConfirm={() => confirmDelete !== null && handleDelete(confirmDelete)}
        title="Delete User"
        message="Are you sure you want to delete this user? This action cannot be undone."
        loading={deleting !== null}
      />
    </>
  );
}
