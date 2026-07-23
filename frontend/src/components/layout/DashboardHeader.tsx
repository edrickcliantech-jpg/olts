"use client";

import { useState, useRef, useEffect } from "react";
import { Search, Bell, Settings, LogOut, ChevronDown } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useRouter, usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";

export function DashboardHeader() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const { user, startLogout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const name = user?.display_name || user?.username || "User";
  const initials = name.slice(0, 2).toUpperCase();

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const handleLogout = async () => {
    await startLogout();
    router.push("/");
  };

  return (
    <div
      data-theme="dark"
      className="relative flex items-center justify-between gap-4 rounded-2xl border border-[var(--border)] bg-[var(--card)] px-4 py-3 shadow-2xl shadow-black/15 dark:shadow-black/40 glass dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]"
    >
      <form autoComplete="off" className="flex items-center gap-2 flex-1 max-w-md">
        <input type="text" name="fakeuser" className="hidden" readOnly tabIndex={-1} />
        <input type="password" name="fakepass" className="hidden" readOnly tabIndex={-1} />
        <Search size={16} className="shrink-0 text-[var(--muted-foreground)]" />
        <input
          type="text"
          name="dashboard-search"
          autoComplete="nope"
          placeholder="Search..."
          className="flex-1 bg-transparent text-sm text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] focus:outline-none"
        />
      </form>

      <div className="flex items-center gap-3">
        <button
          type="button"
          className="relative flex h-8 w-8 items-center justify-center rounded-lg text-[var(--muted-foreground)] hover:bg-[var(--muted)] hover:text-[var(--foreground)] transition-colors"
          aria-label="Notifications"
        >
          <Bell size={16} />
          <span className="absolute -top-0.5 -right-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[var(--primary)] text-[8px] font-bold text-white">
            3
          </span>
        </button>

        <div ref={ref} className="relative">
          <button
            type="button"
            onClick={() => setOpen((p) => !p)}
            className="flex items-center gap-2 pl-3 border-l border-[var(--border)] cursor-pointer"
          >
            <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--primary)] text-[11px] font-semibold text-white overflow-hidden">
              {user?.avatar_url ? (
                <img src={`http://localhost:8001${user.avatar_url}`} alt="" className="h-full w-full object-cover" />
              ) : (
                initials
              )}
            </div>
            <span className="text-sm font-medium text-[var(--foreground)] hidden sm:block">
              {name}
            </span>
            <ChevronDown
              size={14}
              className={`text-[var(--muted-foreground)] transition-transform duration-200 ${open ? "rotate-180" : ""}`}
            />
          </button>

          <AnimatePresence>
            {open && (
              <motion.div
                initial={{ opacity: 0, y: -6, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -6, scale: 0.95 }}
                transition={{ duration: 0.15, ease: "easeOut" }}
                className="absolute right-0 top-full mt-2 w-56 rounded-xl border border-[var(--border)] bg-[var(--card)] shadow-2xl shadow-black/15 dark:shadow-black/40 glass dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] overflow-hidden z-50"
              >
                <div className="px-3 py-2.5 border-b border-[var(--border)]">
                  <p className="text-sm font-medium text-[var(--foreground)] truncate">
                    {name}
                  </p>
                  <p className="text-xs text-[var(--muted-foreground)] capitalize">
                    {user?.role || "user"}
                  </p>
                </div>

                <div className="p-1">
                  <button
                    type="button"
                    onClick={() => { setOpen(false); router.push("/profile/settings"); }}
                    className={cn(
                      "flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-sm transition-colors cursor-pointer",
                      pathname === "/profile/settings"
                        ? "bg-[var(--primary)]/10 text-[var(--primary)]"
                        : "text-[var(--foreground)] hover:bg-[var(--muted)]"
                    )}
                  >
                    <Settings size={15} className={pathname === "/profile/settings" ? "text-[var(--primary)]" : "text-[var(--muted-foreground)]"} />
                    Settings
                  </button>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-red-500 hover:bg-[var(--muted)] transition-colors cursor-pointer"
                  >
                    <LogOut size={15} />
                    Logout
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
