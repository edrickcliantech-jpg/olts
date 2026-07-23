"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { motion } from "framer-motion";
import { Scan, Loader2 } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { fetchPermissions, createPermission, scanRoutes as scanRoutesApi, scanButtons as scanButtonsApi, fetchScannedFeatures } from "@/services/roles";
import type { PermissionDefinition } from "@/services/roles";
import type { PermissionData } from "@/types";
import { cn } from "@/lib/utils";
import { useRealtimeSync } from "@/contexts/UpdatesContext";

export default function ScanPage() {
  const { user: currentUser, fullAccess } = useAuth();
  const router = useRouter();
  const [permissions, setPermissions] = useState<PermissionData[]>([]);
  const [routeFeatures, setRouteFeatures] = useState<PermissionDefinition[]>([]);
  const [buttonFeatures, setButtonFeatures] = useState<PermissionDefinition[]>([]);
  const [scanningRoutes, setScanningRoutes] = useState(false);
  const [scanningButtons, setScanningButtons] = useState(false);
  const [adding, setAdding] = useState<string | null>(null);
  const [bulkAdding, setBulkAdding] = useState(false);
  const [error, setError] = useState("");

  const isAdmin = currentUser?.role === "admin" || fullAccess;

  useEffect(() => {
    if (currentUser && !isAdmin) router.replace("/settings");
  }, [currentUser, isAdmin, router]);

  const loadPermissions = useCallback(async () => {
    try {
      const perms = await fetchPermissions();
      setPermissions(perms);
    } catch {
      setPermissions([]);
    }
  }, []);

  const loadScanned = useCallback(async () => {
    try {
      const features = await fetchScannedFeatures();
      setRouteFeatures(features.filter((f) => f.type === "route" || f.type === "backend"));
      setButtonFeatures(features.filter((f) => f.type === "button"));
    } catch {
      setRouteFeatures([]);
      setButtonFeatures([]);
    }
  }, []);

  useEffect(() => {
    if (!currentUser) return;
    if (!isAdmin) return;
    loadPermissions();
    loadScanned();
  }, [currentUser, isAdmin, loadPermissions, loadScanned]);

  useRealtimeSync((event) => {
    if (event === "permissions:changed" || event === "scanned_features:changed") {
      loadPermissions();
      loadScanned();
    }
  });

  const existingCodenames = useMemo(() => new Set(permissions.map((p) => p.codename)), [permissions]);

  async function handleBulkAdd(features: PermissionDefinition[]) {
    const toAdd = features.filter((f) => !existingCodenames.has(f.codename));
    if (toAdd.length === 0) return;
    setBulkAdding(true);
    setError("");
    try {
      for (const def of toAdd) {
        await createPermission({ codename: def.codename, description: def.description, group: def.group });
      }
      await loadPermissions();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to add permissions");
    } finally {
      setBulkAdding(false);
    }
  }

  async function handleScanRoutes() {
    setScanningRoutes(true);
    setError("");
    try {
      const result = await scanRoutesApi();
      const features = await fetchScannedFeatures();
      setRouteFeatures(features.filter((f) => f.type === "route" || f.type === "backend"));
    } catch (err: unknown) {
      setRouteFeatures([]);
      setError(err instanceof Error ? err.message : "Failed to scan routes");
    } finally {
      setScanningRoutes(false);
    }
  }

  async function handleScanButtons() {
    setScanningButtons(true);
    setError("");
    try {
      const result = await scanButtonsApi();
      const features = await fetchScannedFeatures();
      setButtonFeatures(features.filter((f) => f.type === "button"));
    } catch (err: unknown) {
      setButtonFeatures([]);
      setError(err instanceof Error ? err.message : "Failed to scan buttons");
    } finally {
      setScanningButtons(false);
    }
  }

  async function handleAdd(def: PermissionDefinition) {
    setAdding(def.codename);
    setError("");
    try {
      await createPermission({ codename: def.codename, description: def.description, group: def.group });
      await loadPermissions();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to add permission");
    } finally {
      setAdding(null);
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
    <div className="space-y-4">
      {error && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-400">{error}</div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
          className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5 glass"
        >
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-[var(--primary)]/10 flex items-center justify-center">
                <Scan size={16} className="text-[var(--primary)]" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-[var(--foreground)]">Routes Discovery</h2>
                <p className="text-[10px] text-[var(--muted-foreground)]/50">Routes and backend guards</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {!scanningRoutes && routeFeatures.length > 0 && (
                <>
                  {(() => {
                    const unaddedCount = routeFeatures.filter((f) => !existingCodenames.has(f.codename)).length;
                    return unaddedCount > 0 ? (
                      <button onClick={() => handleBulkAdd(routeFeatures)} disabled={bulkAdding}
                        className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--primary)]/10 text-[10px] text-[var(--primary)] font-medium hover:bg-[var(--primary)]/20 disabled:opacity-40 transition-all"
                      >
                        {bulkAdding ? "Adding..." : `Add All (${unaddedCount})`}
                      </button>
                    ) : null;
                  })()}
                </>
              )}
              <button onClick={handleScanRoutes} disabled={scanningRoutes}
                className={cn(
                  "flex items-center gap-1.5 px-3 py-2 rounded-lg text-[10px] font-medium transition-all border",
                  scanningRoutes ? "opacity-40 cursor-not-allowed" : "hover:bg-[var(--muted)]"
                )}
              >
                {scanningRoutes ? <Loader2 size={12} className="animate-spin" /> : <Scan size={12} />}
                {scanningRoutes ? "Discovering..." : "Discover"}
              </button>
            </div>
          </div>

          {scanningRoutes && (
            <div className="flex items-center gap-2 py-6 text-xs text-[var(--muted-foreground)]/60 justify-center">
              <Loader2 size={14} className="animate-spin" />
              Discovering routes...
            </div>
          )}

          {!scanningRoutes && routeFeatures.length === 0 && (
            <div className="flex flex-col items-center gap-2 py-8 text-xs text-[var(--muted-foreground)]/50 italic">
              <Scan size={24} className="text-[var(--muted-foreground)]/20" />
              <span>Click Discover to find routes and backend guards.</span>
            </div>
          )}

          {!scanningRoutes && routeFeatures.length > 0 && (
            <div className="space-y-2 max-h-[60vh] overflow-y-auto thin-scrollbar">
              {routeFeatures.map((def) => {
                const isLive = existingCodenames.has(def.codename);
                return (
                  <motion.div
                    key={def.codename}
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.2 }}
                    className="flex items-start justify-between gap-2 px-3 py-2.5 rounded-xl border border-[var(--border)]/50 bg-[var(--background)]"
                  >
                    <div className="min-w-0 flex-1 flex items-start gap-2">
                      <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-[var(--foreground)]">{def.codename}</span>
                        {isLive ? (
                          <span className="text-[9px] text-emerald-500/70 border border-emerald-500/20 bg-emerald-500/10 rounded px-1.5 py-0.5">Added</span>
                        ) : (
                          <span className="text-[9px] text-indigo-500/70 border border-indigo-500/20 bg-indigo-500/10 rounded px-1.5 py-0.5">Discovered</span>
                        )}
                      </div>
                      <p className="text-[10px] text-[var(--muted-foreground)]/60 mt-0.5">{def.description}</p>
                      {def.frontend_routes && def.frontend_routes.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 mt-1">
                          {def.frontend_routes.map((route) => {
                            const [label, href] = route.split("|||");
                            return (
                              <Link key={route} href={href} className="text-[10px] text-[var(--primary)] hover:underline">
                                {label} <span className="text-[var(--muted-foreground)]/40">{href}</span>
                              </Link>
                            );
                          })}
                        </div>
                      )}
                    </div>
                    {!isLive && (
                      <button onClick={() => handleAdd(def)} disabled={adding === def.codename}
                        className="shrink-0 px-2.5 py-1.5 rounded-lg bg-[var(--primary)]/10 text-[11px] text-[var(--primary)] font-medium hover:bg-[var(--primary)]/20 disabled:opacity-40 transition-all"
                      >
                        {adding === def.codename ? "..." : "+ Add"}
                      </button>
                    )}
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1, duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
          className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5 glass"
        >
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-[var(--primary)]/10 flex items-center justify-center">
                <Scan size={16} className="text-[var(--primary)]" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-[var(--foreground)]">UI Permission Discovery</h2>
                <p className="text-[10px] text-[var(--muted-foreground)]/50">UI permission checks</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {!scanningButtons && buttonFeatures.length > 0 && (
                <>
                  {(() => {
                    const unaddedCount = buttonFeatures.filter((f) => !existingCodenames.has(f.codename)).length;
                    return unaddedCount > 0 ? (
                      <button onClick={() => handleBulkAdd(buttonFeatures)} disabled={bulkAdding}
                        className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--primary)]/10 text-[10px] text-[var(--primary)] font-medium hover:bg-[var(--primary)]/20 disabled:opacity-40 transition-all"
                      >
                        {bulkAdding ? "Adding..." : `Add All (${unaddedCount})`}
                      </button>
                    ) : null;
                  })()}
                </>
              )}
              <button onClick={handleScanButtons} disabled={scanningButtons}
                className={cn(
                  "flex items-center gap-1.5 px-3 py-2 rounded-lg text-[10px] font-medium transition-all border",
                  scanningButtons ? "opacity-40 cursor-not-allowed" : "hover:bg-[var(--muted)]"
                )}
              >
                {scanningButtons ? <Loader2 size={12} className="animate-spin" /> : <Scan size={12} />}
                {scanningButtons ? "Discovering..." : "Discover"}
              </button>
            </div>
          </div>

          {scanningButtons && (
            <div className="flex items-center gap-2 py-6 text-xs text-[var(--muted-foreground)]/60 justify-center">
              <Loader2 size={14} className="animate-spin" />
              Discovering UI...
            </div>
          )}

          {!scanningButtons && buttonFeatures.length === 0 && (
            <div className="flex flex-col items-center gap-2 py-8 text-xs text-[var(--muted-foreground)]/50 italic">
              <Scan size={24} className="text-[var(--muted-foreground)]/20" />
              <span>Click Discover to find button permission checks.</span>
            </div>
          )}

          {!scanningButtons && buttonFeatures.length > 0 && (
            <div className="space-y-2 max-h-[60vh] overflow-y-auto thin-scrollbar">
              {buttonFeatures.map((def) => {
                const isLive = existingCodenames.has(def.codename);
                return (
                  <motion.div
                    key={def.codename + (def.backend_files?.[0] || "")}
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.2 }}
                    className="flex flex-col gap-1.5 px-3 py-2.5 rounded-xl border border-[var(--border)]/50 bg-[var(--background)]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-[var(--foreground)]">{def.codename}</span>
                        {isLive ? (
                          <span className="text-[9px] text-emerald-500/70 border border-emerald-500/20 bg-emerald-500/10 rounded px-1.5 py-0.5">Added</span>
                        ) : (
                          <span className="text-[9px] text-indigo-500/70 border border-indigo-500/20 bg-indigo-500/10 rounded px-1.5 py-0.5">Discovered</span>
                        )}
                      </div>
                      {!isLive && (
                        <button onClick={() => handleAdd(def)} disabled={adding === def.codename}
                          className="shrink-0 px-2.5 py-1.5 rounded-lg bg-[var(--primary)]/10 text-[11px] text-[var(--primary)] font-medium hover:bg-[var(--primary)]/20 disabled:opacity-40 transition-all"
                        >
                          {adding === def.codename ? "..." : "+ Add"}
                        </button>
                      )}
                    </div>
                    <p className="text-[10px] text-[var(--muted-foreground)]/60">{def.description}</p>
                  </motion.div>
                );
              })}
            </div>
          )}
        </motion.div>
      </div>
    </div>
  );
}
