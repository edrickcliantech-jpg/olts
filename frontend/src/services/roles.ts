import { api } from "./api";
import type { RoleData, PermissionData } from "@/types";

export async function fetchRoles(): Promise<RoleData[]> {
  return api.get("/admin/roles");
}

export async function createRole(data: { name: string; description?: string; full_access?: boolean }): Promise<RoleData> {
  return api.post("/admin/roles", data);
}

export async function updateRole(roleId: number, data: { name?: string; description?: string; full_access?: boolean }): Promise<RoleData> {
  return api.put(`/admin/roles/${roleId}`, data);
}

export async function deleteRole(roleId: number): Promise<void> {
  return api.delete(`/admin/roles/${roleId}`);
}

export async function fetchPermissions(): Promise<PermissionData[]> {
  return api.get("/admin/permissions");
}

export async function fetchPermissionsWithStatus(): Promise<PermissionData[]> {
  return api.get("/admin/permissions-with-status");
}

export async function createPermission(data: { codename: string; description?: string; group?: string }): Promise<PermissionData> {
  return api.post("/admin/permissions", data);
}

export async function updatePermission(permissionId: number, data: { codename: string; description?: string; group?: string }): Promise<PermissionData> {
  return api.put(`/admin/permissions/${permissionId}`, data);
}

export async function deletePermission(permissionId: number): Promise<void> {
  return api.delete(`/admin/permissions/${permissionId}`);
}

export async function bulkDeletePermissions(excludeCodenames: string[]): Promise<{ deleted: number }> {
  return api.post("/admin/permissions/bulk-delete", { exclude_codenames: excludeCodenames });
}

export async function setRolePermissions(roleId: number, permissions: string[]): Promise<RoleData> {
  return api.put(`/admin/roles/${roleId}/permissions`, { permissions });
}

export interface PermissionDefinition {
  codename: string;
  description: string;
  group: string;
  frontend_routes?: string[];
  backend_files?: string[];
  label?: string;
  type?: string;
  permission?: string;
}

export async function scanRoutes(): Promise<{ message: string; count: number }> {
  return api.post("/admin/scan/routes");
}

export async function scanButtons(): Promise<{ message: string; count: number }> {
  return api.post("/admin/scan/buttons");
}

export async function fetchScannedFeatures(): Promise<PermissionDefinition[]> {
  return api.get("/admin/scanned-features");
}
