import { api } from "./api";
import type { UserProfile } from "@/types";

export async function fetchUsers(): Promise<UserProfile[]> {
  return api.get("/admin/users");
}

export async function updateUserRole(userId: number, role: string): Promise<void> {
  return api.put(`/admin/users/${userId}/role`, { role });
}

export async function updateUser(
  userId: number,
  data: {
    username?: string;
    password?: string;
    display_name?: string | null;
    email?: string | null;
    role?: string;
  }
): Promise<UserProfile> {
  return api.put(`/admin/users/${userId}`, data);
}

export async function createUser(data: {
  username: string;
  password: string;
  display_name?: string;
  email?: string;
  role?: string;
}): Promise<UserProfile> {
  return api.post("/admin/users", data);
}

export async function deleteUser(userId: number): Promise<void> {
  return api.delete(`/admin/users/${userId}`);
}

export async function fetchProfile(): Promise<UserProfile> {
  return api.get("/auth/profile");
}
