import { api, ApiError } from "./api";
import type { TokenResponse, User } from "@/types";

const TOKEN_KEY = "auth_token";
const USER_KEY = "auth_user";

function storageFor(remember: boolean): Storage {
  return typeof window === "undefined"
    ? (undefined as unknown as Storage)
    : remember
      ? localStorage
      : sessionStorage;
}

export function clearStoredAuth(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
  sessionStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(USER_KEY);
}

export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_KEY) ?? sessionStorage.getItem(TOKEN_KEY);
}

export function getStoredUser(): User | null {
  if (typeof window === "undefined") return null;
  const raw =
    localStorage.getItem(USER_KEY) ?? sessionStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as User;
  } catch {
    return null;
  }
}

export async function login(
  username: string,
  password: string,
  remember = true
): Promise<{ user: User; token: string }> {
  const res = await api.post<TokenResponse>("/auth/login", {
    username,
    password,
  });

  const token = res.access_token;

  let user: User;
  try {
    const payload = JSON.parse(atob(token.split(".")[1]));
    user = {
      id: payload.id || 0,
      username: payload.sub || username,
      role: payload.role || "admin",
      display_name: payload.display_name ?? null,
      avatar_url: payload.avatar_url ?? null,
    };
  } catch {
    user = { id: 0, username, role: "admin", display_name: null, avatar_url: null };
  }

  const store = storageFor(remember);
  store.setItem(TOKEN_KEY, token);
  store.setItem(USER_KEY, JSON.stringify(user));

  return { user, token };
}

export async function logout(): Promise<void> {
  try {
    await api.post("/auth/logout");
  } catch {
    // ignore — token gets removed regardless
  }
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
  sessionStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(USER_KEY);
}
