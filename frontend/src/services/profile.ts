import { api } from "./api";
import type { Profile } from "@/types";

export async function getProfile(): Promise<Profile> {
  return api.get<Profile>("/auth/profile");
}

export async function updateProfile(data: {
  display_name?: string | null;
  email?: string | null;
  username?: string;
  role?: string;
  avatar_url?: string | null;
}): Promise<Profile> {
  return api.put<Profile>("/auth/profile", data);
}

export async function uploadAvatar(file: File): Promise<{ avatar_url: string }> {
  const token = typeof window !== "undefined" ? localStorage.getItem("auth_token") : null;
  const formData = new FormData();
  formData.append("file", file);
  const headers: Record<string, string> = {};
  if (token) headers["Authorization"] = `Bearer ${token}`;
  const res = await fetch("http://localhost:8001/auth/profile/avatar", {
    method: "POST",
    headers,
    body: formData,
  });
  if (!res.ok) throw new Error("Upload failed");
  return res.json();
}

export async function changePassword(
  old_password: string,
  new_password: string
): Promise<{ message: string }> {
  return api.put<{ message: string }>("/auth/profile/password", {
    old_password,
    new_password,
  });
}
