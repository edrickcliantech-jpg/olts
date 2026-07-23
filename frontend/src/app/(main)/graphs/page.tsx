"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { Plus } from "lucide-react";
import { fetchOlts, fetchOltPing, fetchGraphConfigs, createGraphConfig, deleteGraphConfig, fetchBatchGraphValues } from "@/services/olt";
import { GraphCard, GraphCardSkeleton, NotConfiguredCard } from "@/components/graphs/GraphCard";
import { AddGraphModal } from "@/components/graphs/AddGraphModal";
import { OLTSelector } from "@/components/graphs/OLTSelector";
import { GraphTabs } from "@/components/graphs/GraphTabs";
import type { OLTRecord, GraphMetric, GraphTab, GraphConfig } from "@/types";

const MAX_POINTS = 60;
const POLL_INTERVAL = 5000;

const COLORS = [
  "#3b82f6",
  "#10b981",
  "#f97316",
  "#a855f7",
  "#ef4444",
  "#06b6d4",
  "#eab308",
  "#ec4899",
];

function appendData(
  existing: GraphMetric,
  value: number | null | undefined,
  label: string,
  color: string,
): GraphMetric {
  if (value === null || value === undefined) return existing;
  const point = { timestamp: Date.now(), value };
  const data = [...existing.data, point].slice(-MAX_POINTS);
  const values = data.map((d) => d.value);
  return {
    label,
    unit: "",
    color,
    current: value,
    min: Math.min(...values),
    max: Math.max(...values),
    data,
  };
}

const emptyMetric = (label: string, color: string): GraphMetric => ({
  label,
  unit: "",
  color,
  current: null,
  min: null,
  max: null,
  data: [],
});

export default function GraphsPage() {
  const [olts, setOlts] = useState<OLTRecord[]>([]);
  const [selectedOltId, setSelectedOltId] = useState<number | null>(null);
  const [onlineStatus, setOnlineStatus] = useState<Record<number, boolean>>({});
  const [activeTab, setActiveTab] = useState<GraphTab>("graphs");
  const [loading, setLoading] = useState(true);
  const [initialLoading, setInitialLoading] = useState(true);
  const [connected, setConnected] = useState(false);
  const [graphConfigs, setGraphConfigs] = useState<GraphConfig[]>([]);
  const [showAddModal, setShowAddModal] = useState(false);

  const metricsRef = useRef<Record<number, GraphMetric>>({});
  const failCountRef = useRef(0);
  const connectedRef = useRef(false);
  const [, forceUpdate] = useState(0);

  useEffect(() => {
    fetchOlts()
      .then((data) => {
        setOlts(data);
        if (data.length > 0) setSelectedOltId(data[0].id);
      })
      .catch(() => {})
      .finally(() => setInitialLoading(false));
  }, []);

  useEffect(() => {
    if (!selectedOltId) return;
    fetchOltPing(selectedOltId)
      .then((res) => setOnlineStatus((prev) => ({ ...prev, [selectedOltId]: res.online })))
      .catch(() => setOnlineStatus((prev) => ({ ...prev, [selectedOltId]: false })));
  }, [selectedOltId]);

  useEffect(() => {
    if (!selectedOltId) return;
    fetchGraphConfigs(selectedOltId)
      .then((configs) => {
        setGraphConfigs(configs);
        metricsRef.current = {};
        configs.forEach((c, i) => {
          const color = COLORS[i % COLORS.length];
          metricsRef.current[c.id] = emptyMetric(c.label, color);
        });
      })
      .catch(() => {});
  }, [selectedOltId]);

  useEffect(() => {
    if (!selectedOltId || graphConfigs.length === 0) return;

    failCountRef.current = 0;
    connectedRef.current = false;
    setConnected(false);
    setLoading(true);

    const fetch = async () => {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 8000);
      try {
        const configIds = graphConfigs.map((c) => c.id);
        const values = await fetchBatchGraphValues(configIds);
        const wasDisconnected = failCountRef.current >= 2;
        failCountRef.current = 0;
        if (!connectedRef.current && wasDisconnected) {
          graphConfigs.forEach((c, i) => {
            const color = COLORS[i % COLORS.length];
            metricsRef.current[c.id] = emptyMetric(c.label, color);
          });
        }
        if (!connectedRef.current) {
          connectedRef.current = true;
          setConnected(true);
        }
        graphConfigs.forEach((c, i) => {
          const v = values.find((v) => v.config_id === c.id);
          const color = COLORS[i % COLORS.length];
          const existing = metricsRef.current[c.id];
          if (existing) {
            metricsRef.current[c.id] = appendData(existing, v?.value ?? null, c.label, color);
          }
        });
        setOnlineStatus((prev) => ({ ...prev, [selectedOltId]: true }));
      } catch {
        failCountRef.current += 1;
        if (failCountRef.current >= 2) {
          connectedRef.current = false;
          setConnected(false);
          setOnlineStatus((prev) => ({ ...prev, [selectedOltId]: false }));
        }
      } finally {
        clearTimeout(timeoutId);
        setLoading(false);
        forceUpdate((n) => n + 1);
      }
    };

    fetch();
    const interval = setInterval(fetch, POLL_INTERVAL);
    return () => clearInterval(interval);
  }, [selectedOltId, graphConfigs]);

  const handleOltChange = useCallback((oltId: number) => {
    setSelectedOltId(oltId);
  }, []);

  const handleAddGraph = useCallback(async (label: string, command: string, regex: string) => {
    if (!selectedOltId) return;
    try {
      const config = await createGraphConfig(selectedOltId, label, command, regex);
      const color = COLORS[graphConfigs.length % COLORS.length];
      metricsRef.current[config.id] = emptyMetric(config.label, color);
      setGraphConfigs((prev) => [...prev, config]);
    } catch {}
  }, [selectedOltId, graphConfigs.length]);

  const handleDeleteGraph = useCallback(async (configId: number) => {
    try {
      await deleteGraphConfig(configId);
      delete metricsRef.current[configId];
      setGraphConfigs((prev) => prev.filter((c) => c.id !== configId));
    } catch {}
  }, []);

  const selectedOlt = olts.find((o) => o.id === selectedOltId);

  if (initialLoading) {
    return (
      <div className="p-6 space-y-6">
        <div className="h-10 w-48 bg-[var(--muted)] rounded-xl animate-pulse" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3].map((i) => <GraphCardSkeleton key={i} />)}
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center gap-4">
        <OLTSelector
          olts={olts}
          selectedId={selectedOltId}
          onlineStatus={onlineStatus}
          onChange={handleOltChange}
        />
        <GraphTabs active={activeTab} onChange={setActiveTab} />
      </div>

      {!selectedOltId && (
        <div className="flex items-center justify-center h-64 text-[var(--muted-foreground)] text-sm">
          No OLT devices configured.
        </div>
      )}

      {activeTab === "graphs" && selectedOltId && (
        <>
          {loading && graphConfigs.length === 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[1, 2, 3].map((i) => <GraphCardSkeleton key={i} />)}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {graphConfigs.map((config, i) => {
                const metric = metricsRef.current[config.id];
                if (!metric || metric.data.length === 0) {
                  return (
                    <NotConfiguredCard
                      key={config.id}
                      title={config.label}
                      boardName={selectedOlt?.name || selectedOlt?.host || "OLT"}
                      onDelete={() => handleDeleteGraph(config.id)}
                    />
                  );
                }
                const color = COLORS[i % COLORS.length];
                return (
                  <GraphCard
                    key={config.id}
                    title={config.label}
                    boardName={selectedOlt?.name || selectedOlt?.host || "OLT"}
                    metric={{ ...metric, color }}
                    connected={connected}
                    onDelete={() => handleDeleteGraph(config.id)}
                  />
                );
              })}
              <button
                onClick={() => setShowAddModal(true)}
                className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[var(--border)] bg-[var(--card)]/30 p-5 min-h-[260px] hover:border-[var(--primary)]/40 hover:bg-[var(--card)]/50 transition-all group"
              >
                <div className="w-10 h-10 rounded-full border-2 border-dashed border-[var(--muted-foreground)]/30 group-hover:border-[var(--primary)]/40 flex items-center justify-center mb-2 transition-colors">
                  <Plus size={20} className="text-[var(--muted-foreground)]/40 group-hover:text-[var(--primary)]/60 transition-colors" />
                </div>
                <span className="text-xs text-[var(--muted-foreground)]/50 group-hover:text-[var(--primary)]/60 transition-colors">
                  Add graph
                </span>
              </button>
            </div>
          )}
        </>
      )}

      {activeTab !== "graphs" && (
        <div className="flex flex-col items-center justify-center h-64 text-[var(--muted-foreground)] gap-2">
          <span className="text-sm">{activeTab.charAt(0).toUpperCase() + activeTab.slice(1)} monitoring</span>
          <span className="text-xs opacity-60">Coming soon</span>
        </div>
      )}

      <AddGraphModal
        open={showAddModal}
        onClose={() => setShowAddModal(false)}
        onAdd={handleAddGraph}
      />
    </div>
  );
}
