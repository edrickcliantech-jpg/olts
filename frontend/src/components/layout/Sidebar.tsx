"use client";

import { useRef, useState, useEffect, useCallback, useMemo } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import Image from "next/image";
import { ChevronUp, ChevronDown, ChevronRight } from "lucide-react";
import { APP_NAME } from "@/constants";
import { NAV_ITEMS } from "@/constants/navigation";
import type { NavChild } from "@/constants/navigation";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/useAuth";

export function Sidebar() {
  const navRef = useRef<HTMLDivElement>(null);
  const ulRef = useRef<HTMLUListElement>(null);
  const { permissions, fullAccess } = useAuth();
  const pathname = usePathname();
  const [hovered, setHovered] = useState(false);
  const [sidebarMode, setSidebarMode] = useState<"hover" | "expanded">(() => {
    if (typeof window === "undefined") return "hover";
    const stored = localStorage.getItem("sidebar_mode");
    return stored === "expanded" ? "expanded" : "hover";
  });
  const [canScrollUp, setCanScrollUp] = useState(false);
  const [canScrollDown, setCanScrollDown] = useState(false);
  const [expandedMenu, setExpandedMenu] = useState<string | null>(null);
  const [expandedSubmenu, setExpandedSubmenu] = useState<string | null>(null);
  const [expandedSubSubmenu, setExpandedSubSubmenu] = useState<string | null>(null);
  const [expandedSubSubSubmenu, setExpandedSubSubSubmenu] = useState<string | null>(null);

  const getActiveAncestors = (items: (import("@/constants/navigation").NavItem | import("@/constants/navigation").NavChild)[], pathname: string): string[] => {
    for (const item of items) {
      if (item.children) {
        const nested = getActiveAncestors(item.children, pathname);
        if (nested.length > 0) {
          return [item.label, ...nested];
        }
      }
      if (item.href && (pathname === item.href || pathname.startsWith(item.href + "/"))) {
        return [item.label];
      }
    }
    return [];
  };

  const isExpanded = sidebarMode === "expanded" || (sidebarMode === "hover" && hovered);

  const canAccess = (permission?: string) => {
    if (!permission) return true;
    return fullAccess || permissions.includes(permission);
  };

  const hasVisibleChild = (children: NavChild[]): boolean => {
    return children.some((child) => {
      if (!canAccess(child.permission)) return false;
      if (child.href) return true;
      if (child.children) return hasVisibleChild(child.children);
      return false;
    });
  };

  const visibleItems = useMemo(() => NAV_ITEMS.filter((item) => {
    if (!canAccess(item.permission)) return false;
    if (item.children) {
      if (!hasVisibleChild(item.children) && !canAccess(item.permission)) return false;
    }
    return true;
  }), [permissions, fullAccess]);

  useEffect(() => {
    const ancestors = getActiveAncestors(visibleItems, pathname);
    setExpandedMenu(ancestors[0] || null);
    setExpandedSubmenu(ancestors[1] || null);
    setExpandedSubSubmenu(ancestors[2] || null);
    setExpandedSubSubSubmenu(ancestors[3] || null);
  }, [pathname, visibleItems]);

  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent<"hover" | "expanded">).detail;
      if (detail) setSidebarMode(detail);
    };
    window.addEventListener("sidebar-mode-change", handler);
    return () => window.removeEventListener("sidebar-mode-change", handler);
  }, []);

  const checkOverflow = useCallback(() => {
    const nav = navRef.current;
    const ul = ulRef.current;
    if (!nav || !ul) return;
    const overflows = ul.scrollHeight > nav.clientHeight;
    setCanScrollUp(overflows && nav.scrollTop > 0);
    setCanScrollDown(overflows && nav.scrollTop < ul.scrollHeight - nav.clientHeight - 2);
  }, []);

  useEffect(() => {
    const nav = navRef.current;
    const ul = ulRef.current;
    if (!nav || !ul) return;
    checkOverflow();
    nav.addEventListener("scroll", checkOverflow);
    const ro = new ResizeObserver(checkOverflow);
    ro.observe(nav);
    ro.observe(ul);
    return () => {
      nav.removeEventListener("scroll", checkOverflow);
      ro.disconnect();
    };
  }, [checkOverflow]);

  const scroll = (direction: "up" | "down") => {
    const nav = navRef.current;
    if (!nav) return;
    const amount = direction === "up" ? -160 : 160;
    nav.scrollBy({ top: amount, behavior: "smooth" });
  };

  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(href + "/");

  const isChildActive = (children: NavChild[] | undefined): boolean => {
    if (!children) return false;
    return children.some((child) => {
      if (child.href && (pathname === child.href || pathname.startsWith(child.href + "/"))) return true;
      if (child.children) return isChildActive(child.children);
      return false;
    });
  };

  return (
    <motion.aside
      data-theme="dark"
    onMouseEnter={() => sidebarMode === "hover" && setHovered(true)}
    onMouseLeave={() => { if (sidebarMode === "hover") { setHovered(false); setExpandedMenu(null); } }}
    animate={{ width: sidebarMode === "expanded" || (sidebarMode === "hover" && hovered) ? 256 : 64 }}
      transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
      className="fixed left-4 top-24 bottom-6 z-30 flex flex-col rounded-2xl border border-[var(--border)] bg-[var(--card)] shadow-2xl shadow-black/15 dark:shadow-black/40 glass dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]"
    >
      <div className="flex h-14 shrink-0 items-center px-4">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--primary)]">
          <Image
            src="/logo.svg"
            alt="Logo"
            width={16}
            height={16}
          />
        </div>
        <motion.span
          animate={{ opacity: isExpanded ? 1 : 0, x: isExpanded ? 0 : -8 }}
          transition={{ duration: 0.35 }}
          className="text-sm font-semibold text-[var(--foreground)] truncate ml-3"
        >
          {APP_NAME}
        </motion.span>
      </div>
      <div className="separator-line h-px w-full shrink-0" />

      <div className="relative flex-1 min-h-0">
        {isExpanded && canScrollUp && (
          <button
            type="button"
            onClick={() => scroll("up")}
            className="sticky top-0 z-10 flex w-full justify-center py-1 bg-gradient-to-b from-[var(--card)] to-transparent cursor-pointer"
          >
            <ChevronUp size={16} className="text-[var(--muted-foreground)]" />
          </button>
        )}
        <nav ref={navRef} className="overflow-y-auto py-2 px-2 max-h-full scroll-smooth no-scrollbar">
            <ul ref={ulRef} className="flex flex-col space-y-0.5">
            {visibleItems.map((item) => {
              const active = isActive(item.href);
              const childActive = isChildActive(item.children);
              const hasChildren = !!item.children;
              const isOpen = expandedMenu === item.label;

              return (
                <li key={item.href} className="space-y-1">
                  <div>
                    {hasChildren ? (
                      <>
                        <button
                        type="button"
                        onClick={() => {
                          const next = isOpen ? null : item.label;
                          setExpandedMenu(next);
                          if (next !== "Settings") {
                            setExpandedSubmenu(null);
                            setExpandedSubSubmenu(null);
                            setExpandedSubSubSubmenu(null);
                          }
                        }}
                        className={cn(
                          "group relative flex w-full items-center rounded-lg px-2 py-2 text-sm font-medium transition-colors",
                          active || childActive
                            ? "bg-[var(--primary)]/10 text-[var(--primary)]"
                            : "text-[var(--muted-foreground)] hover:bg-[var(--muted)] hover:text-[var(--foreground)]"
                        )}
                      >
                        {(active || childActive) && (
                          <>
                            <motion.span
                              layoutId="active-indicator"
                              className="absolute left-0 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-full bg-[var(--primary)]"
                              transition={{
                                type: "spring",
                                stiffness: 200,
                                damping: 20,
                              }}
                            />
                            <motion.span
                              animate={{ opacity: [0.4, 0.8, 0.4] }}
                              transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
                              className="absolute inset-0 rounded-lg bg-[var(--primary)]"
                              style={{ opacity: 0.08 }}
                            />
                          </>
                        )}
                        <motion.div
                          animate={{ marginRight: isExpanded ? 12 : 0 }}
                          className={cn(
                            "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors",
                            active || childActive
                              ? "bg-[var(--primary)]/15"
                              : "bg-[var(--muted)] group-hover:bg-[var(--primary)]/10"
                          )}
                        >
                          <motion.div
                            animate={active || childActive ? { scale: [1, 1.12, 1], filter: ["brightness(1)", "brightness(1.3)", "brightness(1)"] } : {}}
                            transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
                          >
                            <item.icon
                              size={18}
                              className={cn(
                                active || childActive
                                  ? "text-[var(--primary)]"
                                  : "text-[var(--muted-foreground)] group-hover:text-[var(--primary)]"
                              )}
                            />
                          </motion.div>
                        </motion.div>
                        <motion.span
                          animate={{ opacity: isExpanded ? 1 : 0, x: isExpanded ? 0 : -8 }}
                          transition={{ duration: 0.35 }}
                          className="flex-1 truncate text-left"
                        >
                          {item.label}
                        </motion.span>
                      {isExpanded && (
                        <motion.div
                          animate={{ rotate: isOpen ? 90 : 0 }}
                          transition={{ duration: 0.2 }}
                        >
                          <ChevronRight size={14} className="text-[var(--muted-foreground)]" />
                        </motion.div>
                      )}
                      {!isExpanded && (
                        <div className="pointer-events-none absolute left-full ml-2 top-1/2 -translate-y-1/2 rounded-md bg-[var(--foreground)] px-2 py-1 text-xs text-[var(--background)] opacity-0 shadow-md transition-opacity group-hover:opacity-100 whitespace-nowrap">
                          {item.label}
                        </div>
                      )}
                      </button>
                      <AnimatePresence initial={false}>
                        {isOpen && (
                          <motion.ul
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: "auto", opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.25, ease: "easeInOut" }}
                            className="overflow-hidden pl-9"
                          >
                            {item.children?.map((child) => {
                              if (child.children) {
                                const isSubmenuOpen = expandedSubmenu === child.label;
                                return (
                                  <li key={child.label} className="space-y-0.5">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const next = expandedSubmenu === child.label ? null : child.label;
                                        setExpandedSubmenu(next);
                                        if (next) {
                                          setExpandedSubSubmenu(null);
                                          setExpandedSubSubSubmenu(null);
                                        }
                                      }}
                                      className={cn(
                                        "group relative flex w-full items-center rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
                                        isSubmenuOpen
                                          ? "bg-[var(--primary)]/10 text-[var(--primary)]"
                                          : "text-[var(--muted-foreground)] hover:bg-[var(--muted)] hover:text-[var(--foreground)]"
                                      )}
                                    >
                                      {isSubmenuOpen && (
                                        <motion.span
                                          layoutId="active-indicator"
                                          className="absolute left-0 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-full bg-[var(--primary)]"
                                          transition={{ type: "spring", stiffness: 200, damping: 20 }}
                                        />
                                      )}
                                      <motion.div
                                        animate={{ rotate: isSubmenuOpen ? 90 : 0 }}
                                        transition={{ duration: 0.2 }}
                                        className="mr-1"
                                      >
                                        <ChevronRight size={12} className="text-[var(--muted-foreground)]" />
                                      </motion.div>
                                      {child.label}
                                    </button>
                                    <AnimatePresence initial={false}>
                                      {isSubmenuOpen && (
                                        <motion.ul
                                          initial={{ height: 0, opacity: 0 }}
                                          animate={{ height: "auto", opacity: 1 }}
                                          exit={{ height: 0, opacity: 0 }}
                                          transition={{ duration: 0.25, ease: "easeInOut" }}
                                          className="overflow-hidden pl-4"
                                        >
                                           {child.children?.map((grandchild) => {
                                             if (grandchild.children) {
                                               const isSubSubmenuOpen = expandedSubSubmenu === grandchild.label;
                                               return (
                                                 <li key={grandchild.label} className="space-y-0.5">
                                                   <button
                                                     type="button"
                                                      onClick={() => {
                                                        const next = expandedSubSubmenu === grandchild.label ? null : grandchild.label;
                                                        setExpandedSubSubmenu(next);
                                                        if (next) {
                                                          setExpandedSubSubSubmenu(null);
                                                        }
                                                    }}
                                                     className={cn(
                                                       "group relative flex w-full items-center rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
                                                       isSubSubmenuOpen
                                                         ? "bg-[var(--primary)]/10 text-[var(--primary)]"
                                                         : "text-[var(--muted-foreground)] hover:bg-[var(--muted)] hover:text-[var(--foreground)]"
                                                     )}
                                                   >
                                                     {isSubSubmenuOpen && (
                                                       <motion.span
                                                         layoutId="active-indicator"
                                                         className="absolute left-0 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-full bg-[var(--primary)]"
                                                         transition={{ type: "spring", stiffness: 200, damping: 20 }}
                                                       />
                                                     )}
                                                     <motion.div
                                                       animate={{ rotate: isSubSubmenuOpen ? 90 : 0 }}
                                                       transition={{ duration: 0.2 }}
                                                       className="mr-1"
                                                     >
                                                       <ChevronRight size={12} className="text-[var(--muted-foreground)]" />
                                                     </motion.div>
                                                     {grandchild.label}
                                                   </button>
                                                   <AnimatePresence initial={false}>
                                                     {isSubSubmenuOpen && (
                                                       <motion.ul
                                                         initial={{ height: 0, opacity: 0 }}
                                                         animate={{ height: "auto", opacity: 1 }}
                                                         exit={{ height: 0, opacity: 0 }}
                                                         transition={{ duration: 0.25, ease: "easeInOut" }}
                                                         className="overflow-hidden pl-4"
                                                       >
                                                          {grandchild.children?.map((greatGrandchild) => {
                                                            if (greatGrandchild.children) {
                                                              const isSubSubSubmenuOpen = expandedSubSubSubmenu === greatGrandchild.label;
                                                              return (
                                                                <li key={greatGrandchild.label} className="space-y-0.5">
                                                                  <button
                                                                    type="button"
                                                                     onClick={() => {
                                                                       const next = expandedSubSubSubmenu === greatGrandchild.label ? null : greatGrandchild.label;
                                                                       setExpandedSubSubSubmenu(next);
                                                                     }}
                                                                    className={cn(
                                                                      "group relative flex w-full items-center rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
                                                                      isSubSubSubmenuOpen
                                                                        ? "bg-[var(--primary)]/10 text-[var(--primary)]"
                                                                        : "text-[var(--muted-foreground)] hover:bg-[var(--muted)] hover:text-[var(--foreground)]"
                                                                    )}
                                                                  >
                                                                    {isSubSubSubmenuOpen && (
                                                                      <motion.span
                                                                        layoutId="active-indicator"
                                                                        className="absolute left-0 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-full bg-[var(--primary)]"
                                                                        transition={{ type: "spring", stiffness: 200, damping: 20 }}
                                                                      />
                                                                    )}
                                                                    <motion.div
                                                                      animate={{ rotate: isSubSubSubmenuOpen ? 90 : 0 }}
                                                                      transition={{ duration: 0.2 }}
                                                                      className="mr-1"
                                                                    >
                                                                      <ChevronRight size={12} className="text-[var(--muted-foreground)]" />
                                                                    </motion.div>
                                                                    {greatGrandchild.label}
                                                                  </button>
                                                                  <AnimatePresence initial={false}>
                                                                    {isSubSubSubmenuOpen && (
                                                                      <motion.ul
                                                                        initial={{ height: 0, opacity: 0 }}
                                                                        animate={{ height: "auto", opacity: 1 }}
                                                                        exit={{ height: 0, opacity: 0 }}
                                                                        transition={{ duration: 0.25, ease: "easeInOut" }}
                                                                        className="overflow-hidden pl-4"
                                                                      >
                                                                        {greatGrandchild.children?.map((greatGreatGrandchild) => {
                                                                          const greatGreatGrandchildActive = pathname === greatGreatGrandchild.href || (greatGreatGrandchild.href && pathname.startsWith(greatGreatGrandchild.href + "/"));
                                                                          return (
                                                                            <li key={greatGreatGrandchild.href}>
                                                                              <Link
                                                                                href={greatGreatGrandchild.href!}
                                                                                className={cn(
                                                                                  "flex items-center rounded-lg px-3 py-1.5 text-xs font-medium transition-colors my-0.5",
                                                                                  greatGreatGrandchildActive
                                                                                    ? "bg-[var(--primary)]/10 text-[var(--primary)]"
                                                                                    : "text-[var(--muted-foreground)] hover:bg-[var(--muted)] hover:text-[var(--foreground)]"
                                                                                )}
                                                                              >
                                                                                <span className="mr-2 text-[var(--muted-foreground)]">&bull;</span>
                                                                                {greatGreatGrandchild.label}
                                                                              </Link>
                                                                            </li>
                                                                          );
                                                                        })}
                                                                      </motion.ul>
                                                                    )}
                                                                  </AnimatePresence>
                                                                </li>
                                                              );
                                                            }

                                                            const greatGrandchildActive = pathname === greatGrandchild.href || (greatGrandchild.href && pathname.startsWith(greatGrandchild.href + "/"));
                                                            return (
                                                              <li key={greatGrandchild.href}>
                                                                <Link
                                                                  href={greatGrandchild.href!}
                                                                  className={cn(
                                                                    "flex items-center rounded-lg px-3 py-1.5 text-xs font-medium transition-colors my-0.5",
                                                                    greatGrandchildActive
                                                                      ? "bg-[var(--primary)]/10 text-[var(--primary)]"
                                                                      : "text-[var(--muted-foreground)] hover:bg-[var(--muted)] hover:text-[var(--foreground)]"
                                                                  )}
                                                                >
                                                                  <span className="mr-2 text-[var(--muted-foreground)]">&bull;</span>
                                                                  {greatGrandchild.label}
                                                                </Link>
                                                              </li>
                                                            );
                                                          })}
                                                       </motion.ul>
                                                     )}
                                                   </AnimatePresence>
                                                 </li>
                                               );
                                             }

                                             const grandchildActive = pathname === grandchild.href || (grandchild.href && pathname.startsWith(grandchild.href + "/"));
                                             return (
                                               <li key={grandchild.href}>
                                                 <Link
                                                   href={grandchild.href!}
                                                   className={cn(
                                                     "flex items-center rounded-lg px-3 py-1.5 text-xs font-medium transition-colors my-0.5",
                                                     grandchildActive
                                                       ? "bg-[var(--primary)]/10 text-[var(--primary)]"
                                                       : "text-[var(--muted-foreground)] hover:bg-[var(--muted)] hover:text-[var(--foreground)]"
                                                   )}
                                                 >
                                                   <span className="mr-2 text-[var(--muted-foreground)]">&bull;</span>
                                                   {grandchild.label}
                                                 </Link>
                                               </li>
                                             );
                                           })}
                                      </motion.ul>
                                    )}
                                  </AnimatePresence>
                                </li>
                              );
                            }

                            const childActive = pathname === child.href || pathname.startsWith(child.href + "/");
                            return (
                              <li key={child.href}>
                                <Link
                                  href={child.href!}
                                  className={cn(
                                    "flex items-center rounded-lg px-3 py-1.5 text-xs font-medium transition-colors my-0.5",
                                    childActive
                                      ? "bg-[var(--primary)]/10 text-[var(--primary)]"
                                      : "text-[var(--muted-foreground)] hover:bg-[var(--muted)] hover:text-[var(--foreground)]"
                                  )}
                                >
                                  <span className="mr-2 text-[var(--muted-foreground)]">&bull;</span>
                                  {child.label}
                                </Link>
                              </li>
                            );
                          })}
                        </motion.ul>
                      )}
                    </AnimatePresence>
                  </>
                ) : (
                  <Link
                    href={item.href}
                    className={cn(
                    "group relative flex items-center rounded-lg px-2 py-2 text-sm font-medium transition-colors",
                    active
                      ? "bg-[var(--primary)]/10 text-[var(--primary)]"
                      : "text-[var(--muted-foreground)] hover:bg-[var(--muted)] hover:text-[var(--foreground)]"
                  )}
                >
                  {active && (
                    <>
                        <motion.span
                          layoutId="active-indicator"
                          className="absolute left-0 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-full bg-[var(--primary)]"
                          transition={{
                            type: "spring",
                            stiffness: 60,
                            damping: 12,
                          }}
                        />
                      <motion.span
                        animate={{ opacity: [0.4, 0.8, 0.4] }}
                        transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
                        className="absolute inset-0 rounded-lg bg-[var(--primary)]"
                        style={{ opacity: 0.08 }}
                      />
                    </>
                  )}
                  <motion.div
                    animate={{ marginRight: isExpanded ? 12 : 0 }}
                    className={cn(
                      "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors",
                      active
                        ? "bg-[var(--primary)]/15"
                        : "bg-[var(--muted)] group-hover:bg-[var(--primary)]/10"
                    )}
                  >
                    <motion.div
                      animate={active ? { scale: [1, 1.12, 1], filter: ["brightness(1)", "brightness(1.3)", "brightness(1)"] } : {}}
                      transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
                    >
                      <item.icon
                        size={18}
                        className={cn(
                          active
                            ? "text-[var(--primary)]"
                            : "text-[var(--muted-foreground)] group-hover:text-[var(--primary)]"
                        )}
                      />
                    </motion.div>
                  </motion.div>
                  <motion.span
                    animate={{ opacity: isExpanded ? 1 : 0, x: isExpanded ? 0 : -8 }}
                    transition={{ duration: 0.35 }}
                    className="truncate"
                  >
                    {item.label}
                  </motion.span>
                  {!isExpanded && (
                    <div className="pointer-events-none absolute left-full ml-2 top-1/2 -translate-y-1/2 rounded-md bg-[var(--foreground)] px-2 py-1 text-xs text-[var(--background)] opacity-0 shadow-md transition-opacity group-hover:opacity-100 whitespace-nowrap">
                      {item.label}
                    </div>
                  )}
                </Link>
              )}
              </div>
              <div className="separator-line h-px w-full opacity-40" />
            </li>
            );
          })}
        </ul>
      </nav>
      {isExpanded && canScrollDown && (
        <button
          type="button"
          onClick={() => scroll("down")}
          className="sticky bottom-0 z-10 flex w-full justify-center py-1 bg-gradient-to-t from-[var(--card)] to-transparent cursor-pointer"
        >
          <ChevronDown size={16} className="text-[var(--muted-foreground)]" />
        </button>
      )}
    </div>
  </motion.aside>
  );
}
