import { api } from "./api";
import type { OLTRecord, OLTHealth, BoardInfo, OLTInfo, GraphConfig, GraphValue } from "@/types";

export type { OLTRecord, OLTHealth, BoardInfo, OLTInfo, GraphConfig, GraphValue };

export async function fetchOlts(): Promise<OLTRecord[]> {
  return api.get("/olt/list");
}

export async function fetchOltHealth(oltId?: number, signal?: AbortSignal): Promise<OLTHealth> {
  const params = oltId ? `?olt_id=${oltId}` : "";
  return api.get(`/olt/health${params}`, { signal });
}

export async function fetchOltBoards(oltId?: number): Promise<BoardInfo[]> {
  const params = oltId ? `?olt_id=${oltId}` : "";
  return api.get(`/olt/boards${params}`);
}

export async function fetchOltInfo(oltId?: number): Promise<OLTInfo> {
  const params = oltId ? `?olt_id=${oltId}` : "";
  return api.get(`/olt/info${params}`);
}

export async function fetchOltPing(oltId?: number): Promise<{ online: boolean }> {
  const params = oltId ? `?olt_id=${oltId}` : "";
  return api.get(`/olt/ping${params}`);
}

export async function fetchOltPingAll(): Promise<Record<number, boolean>> {
  return api.get("/olt/ping-all");
}

export async function fetchGraphConfigs(oltId: number): Promise<GraphConfig[]> {
  return api.get(`/olt/graph-configs?olt_id=${oltId}`);
}

export async function createGraphConfig(oltId: number, label: string, command: string, regex: string): Promise<GraphConfig> {
  return api.post("/olt/graph-configs", { olt_id: oltId, label, command, regex });
}

export async function updateGraphConfig(configId: number, data: { label?: string; command?: string; regex?: string }): Promise<GraphConfig> {
  return api.put(`/olt/graph-configs/${configId}`, data);
}

export async function deleteGraphConfig(configId: number): Promise<void> {
  return api.delete(`/olt/graph-configs/${configId}`);
}

export async function fetchGraphValue(configId: number): Promise<GraphValue> {
  return api.get(`/olt/graph-configs/${configId}/value`);
}

export async function fetchBatchGraphValues(configIds: number[]): Promise<GraphValue[]> {
  return api.post("/olt/graph-configs/batch-value", { config_ids: configIds });
}

export async function createOlt(data: {
  host: string;
  port?: number;
  name?: string;
  location?: string;
  connection_type?: string;
  vendor?: string | null;
  model?: string | null;
}): Promise<OLTRecord> {
  return api.post("/olt", data);
}

export async function updateOlt(oltId: number, data: {
  host?: string;
  port?: number;
  name?: string;
  location?: string;
  connection_type?: string;
  vendor?: string | null;
  model?: string | null;
}): Promise<OLTRecord> {
  return api.put(`/olt/${oltId}`, data);
}

export async function deleteOlt(oltId: number): Promise<void> {
  return api.delete(`/olt/${oltId}`);
}

export async function testOltConnection(oltId: number): Promise<{ success: boolean; output: string | null; message: string }> {
  return api.post(`/olt/${oltId}/test`);
}

export async function testCommand(data: {
  host: string;
  port: number;
  connection_type: string;
  command_type: string;
  username?: string;
  password?: string;
  command_sequence?: { cmd: string; desc?: string }[];
}): Promise<{ success: boolean; output: string | null; message: string; vendor?: string | null; model?: string | null }> {
  return api.post("/olt/test-command", data);
}

export interface AvailableCommand {
  id: number;
  command_type: string;
  command: string;
  connection_type: string;
  description: string | null;
  command_sequence: { cmd: string; desc: string }[] | null;
  has_sequence: boolean;
}

export interface RunCommandResult {
  success: boolean;
  command_type: string;
  connection_type: string;
  data: unknown;
  raw_output: string | null;
  command_used: string;
}

export async function fetchAvailableCommands(oltId: number): Promise<AvailableCommand[]> {
  return api.get<AvailableCommand[]>(`/olt/available-commands?olt_id=${oltId}`);
}

export async function runCommand(oltId: number, commandType: string): Promise<RunCommandResult> {
  return api.post<RunCommandResult>("/olt/run-command", { olt_id: oltId, command_type: commandType });
}
