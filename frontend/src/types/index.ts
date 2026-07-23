export type ThemeMode = "light" | "dark" | "system";

export type AccentColor = "blue" | "green" | "purple" | "pink" | "orange";

export interface Settings {
  theme: ThemeMode;
}

export interface LoginRequest {
  username: string;
  password: string;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
}

export interface User {
  id: number;
  username: string;
  role: string;
  display_name: string | null;
  avatar_url: string | null;
}

export interface Profile {
  id: number;
  username: string;
  display_name: string | null;
  email: string | null;
  role: string;
  avatar_url: string | null;
  created_at: string | null;
}

export interface OLTRecord {
  id: number;
  host: string;
  port: number;
  name: string | null;
  location: string | null;
  vendor: string | null;
  model: string | null;
  connection_type: string;
}

export interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
}

export interface GraphDataPoint {
  timestamp: number;
  value: number;
}

export interface GraphMetric {
  label: string;
  unit: string;
  current: number | null;
  min: number | null;
  max: number | null;
  data: GraphDataPoint[];
  color: string;
}

export interface OLTHealth {
  cpu: { current?: number; m1?: number; m5?: number };
  memory: { usage?: number };
  temperature: { celsius?: number };
}

export interface BoardInfo {
  slot: number;
  name: string;
  status: string;
}

export interface OLTInfo {
  version?: string;
  patch?: string;
  product?: string;
  uptime?: string;
}

export type GraphTab = "graphs" | "olt" | "uplink" | "pon" | "traffic" | "signal";

export interface GraphConfig {
  id: number;
  olt_id: number;
  label: string;
  command: string;
  regex: string;
  position: number;
  enabled: boolean;
}

export interface GraphValue {
  config_id: number;
  value: number | null;
  raw_output: string | null;
}

export interface UserProfile {
  id: number;
  username: string;
  display_name: string | null;
  email: string | null;
  role: string;
  created_at?: string | null;
  password_exists?: boolean;
}

export interface RoleData {
  id: number;
  name: string;
  description: string | null;
  is_system: boolean;
  full_access: boolean;
  permissions: string[];
}

export interface PermissionData {
  id: number;
  codename: string;
  description: string | null;
  group: string | null;
  is_stale?: boolean;
  feature_type?: string | null;
}
