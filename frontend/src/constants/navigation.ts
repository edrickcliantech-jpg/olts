import type { LucideIcon } from "lucide-react";
import {
  LayoutDashboard,
  Users,
  WifiOff,
  CheckCircle2,
  LineChart,
  Bell,
  Activity,
  BarChart3,
  Settings,
} from "lucide-react";

export interface NavChild {
  label: string;
  href?: string;
  permission?: string;
  children?: NavChild[];
}

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  permission?: string;
  children?: NavChild[];
}

export const NAV_ITEMS: NavItem[] = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard, permission: "view_dashboard" },
  { label: "Subscribers", href: "/subscribers", icon: Users, permission: "view_subscribers",
    children: [
      { label: "Unconfigured", href: "/subscribers/unconfigured", permission: "view_subscribers" },
      { label: "Configured", href: "/subscribers/configured", permission: "view_subscribers" },
    ],
  },
  { label: "Graphs", href: "/graphs", icon: LineChart, permission: "view_graphs" },
  { label: "Events", href: "/events", icon: Bell, permission: "view_events" },
  { label: "Diagnostics", href: "/diagnostics", icon: Activity, permission: "view_diagnostics" },
  {
    label: "Reports",
    href: "/reports",
    icon: BarChart3,
    permission: "view_reports",
    children: [
      { label: "Daily Reports", href: "/reports/daily", permission: "view_reports" },
      { label: "Monthly Reports", href: "/reports/monthly", permission: "view_reports" },
      { label: "Annual Reports", href: "/reports/annual", permission: "view_reports" },
    ],
  },
  { label: "Settings", href: "/settings", icon: Settings, permission: "view_settings",
    children: [
      { label: "Accounts", children: [
        { label: "Users", href: "/settings/accounts", permission: "manage_users" },
        { label: "Authorization", href: "/settings/authorization", permission: "manage_roles" },
        { label: "Permissions", href: "/settings/permissions", permission: "manage_roles" },
        { label: "Discovery", href: "/settings/scan", permission: "manage_roles" },
      ]},
      { label: "OLT", permission: "view_olt", children: [
        { label: "Graph Config", permission: "view_olt", children: [
          { label: "OLT", href: "/settings/graph-config/olt", permission: "view_olt" },
          { label: "Uplink", href: "/settings/graph-config/uplink", permission: "view_olt" },
          { label: "PON", href: "/settings/graph-config/pon", permission: "view_olt" },
          { label: "Traffic", href: "/settings/graph-config/traffic", permission: "view_olt" },
          { label: "Signals", href: "/settings/graph-config/signals", permission: "view_olt" },
        ]},
        { label: "OLT Configuration", permission: "manage_olt", children: [
          { label: "OLTs", href: "/settings/olt-config/olts", permission: "manage_olt" },
          { label: "Commands", href: "/settings/olt-config/commands", permission: "manage_olt" },
          { label: "Plan Config", href: "/settings/olt-config/olt-plan-config", permission: "manage_olt" },
        ]},
      ]},
    ],
  },
];
