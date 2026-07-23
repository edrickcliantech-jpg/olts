import { api } from "./api";

export interface CommandStep {
  cmd: string;
  desc: string;
}

export interface CommandData {
  id: number;
  olt_id: number | null;
  olt_name: string | null;
  command_type: string;
  connection_type: string;
  command_sequence: CommandStep[] | null;
  description: string | null;
  is_active: boolean;
  created_at: string | null;
}

export interface CommandTestResult {
  success: boolean;
  data: unknown;
  raw_output: string | null;
  command_used: string;
  error: string | null;
}

export async function fetchAllCommands(): Promise<CommandData[]> {
  return api.get<CommandData[]>("/admin/all-commands");
}

export async function createCommand(data: {
  olt_id?: number;
  command_type: string;
  connection_type?: string;
  command_sequence?: CommandStep[];
  description?: string;
  is_active?: boolean;
}): Promise<CommandData> {
  return api.post<CommandData>("/admin/commands", data);
}

export async function updateCommand(commandId: number, data: {
  command_type?: string;
  connection_type?: string;
  command_sequence?: CommandStep[];
  description?: string;
  is_active?: boolean;
  olt_id?: number;
}): Promise<CommandData> {
  return api.put<CommandData>(`/admin/commands/${commandId}`, data);
}

export async function deleteCommand(commandId: number): Promise<void> {
  return api.delete<void>(`/admin/commands/${commandId}`);
}

export async function testCommand(commandId: number, oltId: number): Promise<CommandTestResult> {
  return api.post<CommandTestResult>(`/admin/commands/${commandId}/test`, { olt_id: oltId });
}

export async function fetchDbaProfiles(oltId: number): Promise<{ success: boolean; profiles: Array<{ id: number; name: string; type: string; assure: string; max: string }>; raw_output: string; message?: string }> {
  return api.get(`/dba-profiles/list?olt_id=${oltId}`);
}

export async function fetchLineProfiles(oltId: number): Promise<{ success: boolean; profiles: Array<{ id: number; name: string }>; raw_output: string; message?: string }> {
  return api.get(`/dba-profiles/list-line?olt_id=${oltId}`);
}

export async function createDbaProfile(oltId: number, name: string, assureMbps: number, maxMbps: number): Promise<{ success: boolean; message: string; output?: string }> {
  return api.post("/dba-profiles/create", { olt_id: oltId, name, assure_mbps: assureMbps, max_mbps: maxMbps });
}

export async function deleteDbaProfile(oltId: number, profileName: string): Promise<{ success: boolean; message: string; output?: string }> {
  return api.delete(`/dba-profiles/${encodeURIComponent(profileName)}?olt_id=${oltId}`);
}

// ==================== TRAFFIC TABLES ====================

export interface TrafficTable {
  index: number;
  name: string;
  cir: number;
  pir: number;
}

export async function fetchTrafficTables(oltId: number): Promise<{ success: boolean; tables: TrafficTable[]; raw_output: string; message?: string }> {
  return api.get(`/dba-profiles/traffic-tables?olt_id=${oltId}`);
}

export async function createTrafficTable(oltId: number, name: string, cir: number, pir: number, index?: number): Promise<{ success: boolean; message: string; output?: string }> {
  return api.post("/dba-profiles/traffic-tables/create", { olt_id: oltId, name, cir, pir, index });
}

export async function deleteTrafficTable(oltId: number, index: number): Promise<{ success: boolean; message: string; output?: string }> {
  return api.delete(`/dba-profiles/traffic-tables/${index}?olt_id=${oltId}`);
}

// ==================== LINE PROFILES ====================

export async function createLineProfile(oltId: number, name: string, dbaProfileId: number, vlan?: number, index?: number): Promise<{ success: boolean; message: string; output?: string }> {
  return api.post("/dba-profiles/line-profiles/create", { olt_id: oltId, name, dba_profile_id: dbaProfileId, vlan, index });
}

export async function deleteLineProfile(oltId: number, profileName: string): Promise<{ success: boolean; message: string; output?: string }> {
  return api.delete(`/dba-profiles/line-profiles/${encodeURIComponent(profileName)}?olt_id=${oltId}`);
}
