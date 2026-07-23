"use client";

import {
  useState,
  useEffect,
  useCallback,
  type ReactNode,
} from "react";
import { AuthContext } from "@/contexts/AuthContext";
import { api } from "@/services/api";
import type { User } from "@/types";
import {
  login as authLogin,
  logout as authLogout,
  getStoredToken,
  getStoredUser,
  clearStoredAuth,
} from "@/services/auth";
import { getProfile } from "@/services/profile";

function isTokenExpired(token: string): boolean {
  try {
    const payload = JSON.parse(atob(token.split(".")[1]));
    if (typeof payload.exp === "number") {
      return payload.exp * 1000 < Date.now();
    }
  } catch {
    return true;
  }
  return false;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [permissions, setPermissions] = useState<string[]>([]);
  const [fullAccess, setFullAccess] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [loggingOut, setLoggingOut] = useState(false);

  const refreshPermissions = useCallback(async () => {
    try {
      const res = await api.get<{ permissions: string[]; full_access?: boolean }>("/auth/me/permissions");
      setPermissions(res.permissions);
      setFullAccess(res.full_access ?? false);
    } catch {
      setPermissions([]);
      setFullAccess(false);
    }
  }, []);

  useEffect(() => {
    const storedToken = getStoredToken();
    const storedUser = getStoredUser();
    if (storedToken && storedUser && !isTokenExpired(storedToken)) {
      setToken(storedToken);
      setUser(storedUser);
      getProfile()
        .then((p) => {
          const fresh: User = {
            id: p.id,
            username: p.username,
            role: p.role,
            display_name: p.display_name,
            avatar_url: p.avatar_url,
          };
          setUser(fresh);
          const store =
            sessionStorage.getItem("auth_token") === storedToken
              ? sessionStorage
              : localStorage;
          store.setItem("auth_user", JSON.stringify(fresh));
          refreshPermissions();
        })
        .catch(() => {
          clearStoredAuth();
          setToken(null);
          setUser(null);
          setPermissions([]);
          setFullAccess(false);
        });
    } else {
      if (storedToken) {
        clearStoredAuth();
      }
      setToken(null);
      setUser(null);
    }
    setIsLoading(false);
  }, [refreshPermissions]);

  const login = useCallback(
    async (username: string, password: string, remember = true) => {
      const result = await authLogin(username, password, remember);
      setToken(result.token);
      setUser(result.user);
      try {
        const res = await api.get<{
          permissions: string[];
          full_access?: boolean;
        }>("/auth/me/permissions");
        setPermissions(res.permissions);
        setFullAccess(res.full_access ?? false);
      } catch {
        setPermissions([]);
        setFullAccess(false);
      }
    },
    [refreshPermissions]
  );

  const logout = useCallback(async () => {
    await authLogout();
    setToken(null);
    setUser(null);
    setPermissions([]);
    setFullAccess(false);
  }, []);

  const startLogout = useCallback(async () => {
    setLoggingOut(true);
    await authLogout();
    setToken(null);
    setUser(null);
    setPermissions([]);
    setFullAccess(false);
    setLoggingOut(false);
  }, []);

  const updateUser = useCallback((updated: User) => {
    setUser(updated);
    const store =
      sessionStorage.getItem("auth_token") !== null
        ? sessionStorage
        : localStorage;
    store.setItem("auth_user", JSON.stringify(updated));
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        permissions,
        fullAccess,
        isAuthenticated: !!token && !!user,
        isLoading,
        loggingOut,
        login,
        logout,
        startLogout,
        updateUser,
        refreshPermissions,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
