"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { NAV_ITEMS } from "@/constants/navigation";

const PUBLIC_ROUTES = ["/", "/unauthorized"];

function getRequiredPermission(pathname: string): string | undefined {
  if (pathname === "/") return undefined;
  for (const item of NAV_ITEMS) {
    if (item.href === pathname) return item.permission;
    if (item.children) {
      for (const child of item.children) {
        if (child.href === pathname) return child.permission;
        if (child.children) {
          for (const grand of child.children) {
            if (grand.href === pathname) return grand.permission;
          }
        }
      }
    }
  }
  return undefined;
}

export function RouteGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { isAuthenticated, permissions, fullAccess, isLoading } = useAuth();
  const pathname = usePathname();

  useEffect(() => {
    if (isLoading) return;
    if (!isAuthenticated) return;
    if (PUBLIC_ROUTES.includes(pathname)) return;

    const required = getRequiredPermission(pathname);
    if (!required) return;

    const hasAccess = fullAccess || permissions.includes(required);
    if (!hasAccess) {
      router.push("/unauthorized");
    }
  }, [isAuthenticated, isLoading, permissions, fullAccess, pathname, router]);

  if (isLoading) return null;
  if (!isAuthenticated && !PUBLIC_ROUTES.includes(pathname)) return null;

  return <>{children}</>;
}
