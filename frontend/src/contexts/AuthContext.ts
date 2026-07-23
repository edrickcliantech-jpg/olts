"use client";

import { createContext } from "react";
import type { User } from "@/types";

export interface AuthContextValue {
  user: User | null;
  token: string | null;
  permissions: string[];
  fullAccess: boolean;
  isAuthenticated: boolean;
  isLoading: boolean;
  loggingOut: boolean;
  login: (
    username: string,
    password: string,
    remember?: boolean
  ) => Promise<void>;
  logout: () => Promise<void>;
  startLogout: () => Promise<void>;
  updateUser: (user: User) => void;
  refreshPermissions: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | undefined>(
  undefined
);
