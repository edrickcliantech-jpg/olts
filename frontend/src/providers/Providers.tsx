"use client";

import { type ReactNode } from "react";
import { ThemeProvider } from "next-themes";
import { AccentProvider } from "./AccentProvider";
import { SettingsProvider } from "./SettingsProvider";
import { AuthProvider } from "./AuthProvider";
import { UpdatesProvider } from "@/contexts/UpdatesContext";

export function Providers({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange={false}
    >
      <AccentProvider>
        <SettingsProvider>
          <AuthProvider>
            <UpdatesProvider>
              {children}
            </UpdatesProvider>
          </AuthProvider>
        </SettingsProvider>
      </AccentProvider>
    </ThemeProvider>
  );
}
