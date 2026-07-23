<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# Project: OLT Manager — ISP Management Frontend

Next.js 16.2.9 · React 19 · TypeScript 5 · Tailwind CSS v4 · Framer Motion · next-themes · Lucide

## Architecture

```
src/
  app/
    globals.css              # Tailwind entry + CSS variables (light/dark + 5 accent colors)
    layout.tsx               # Root layout: Geist fonts, Providers wrapper, suppressHydrationWarning
    page.tsx                 # Entry — renders LoginPage
    login/                   # (future) dedicated login route
    dashboard/
      layout.tsx             # Wraps all /dashboard/* routes with DashboardShell
      page.tsx               # Dashboard overview placeholder
      subscribers/page.tsx   # Placeholder
      billing/page.tsx       # Placeholder
      olt/page.tsx           # Placeholder
      tickets/page.tsx       # Placeholder
      inventory/page.tsx     # Placeholder
      reports/page.tsx       # Placeholder
      settings/page.tsx      # Placeholder
  components/
    auth/
      LoginCard.tsx          # Expandable card, 400px↔640px width animation, social panel slides in
      LoginForm.tsx          # Email/password form with validation, show/hide password, loading state
      LoginHeader.tsx        # Logo icon + app name + subtitle, staggered entrance, pulsing glow
      LoginSocial.tsx        # Google/GitHub/Microsoft buttons with staggered blur→sharp entrance
    layout/
      CLIButton.tsx          # Floating CLI terminal (bottom-right). Uses API-based command execution via POST /olt/execute (not WebSocket/xterm). Stores command history in state with loading/error states.
      DashboardShell.tsx     # Sidebar wrapper + main content area, manages collapsed state
      Sidebar.tsx            # Fixed left sidebar, w-64/w-16, nav links, active indicator, tooltips
    settings/
      SettingsPanel.tsx      # Floating button (top-right) + expandable panel: theme + accent controls
    ui/
      Button.tsx             # 4 variants (primary/ghost/outline/link), 3 sizes, loading spinner
      Card.tsx               # Card/Header/Content/Footer composition
      Divider.tsx            # Themed horizontal divider
      Input.tsx              # Styled input with label + error state
      Label.tsx              # Label primitive
  contexts/
    AccentContext.ts         # Accent color context definition
    SettingsContext.ts       # Theme settings context definition
    SidebarContext.ts        # Sidebar collapse state context
  hooks/
    useAccent.ts             # Hook wrapper with null check
    useSettings.ts           # Hook wrapper with null check
    useSidebar.ts            # Hook wrapper with null check
  providers/
    AccentProvider.tsx       # Accent state + localStorage persistence + data-accent attribute
    Providers.tsx            # Composition: ThemeProvider > AccentProvider > SettingsProvider
  constants/
    index.ts                 # APP_NAME, APP_SUBTITLE, ACCENT_COLORS, STORAGE_KEYS, IDs
    navigation.ts            # NAV_ITEMS — 8 nav entries with label/href/LucideIcon
  types/
    index.ts                 # ThemeMode, AccentColor, Settings, LoginFormData, User
  lib/
    utils.ts                 # cn() — clsx + tailwind-merge
```

## Routes

| Path | Component | Status |
|------|-----------|--------|
| `/` | LoginPage | Built |
| `/dashboard` | Dashboard overview | Placeholder |
| `/dashboard/subscribers` | SubscribersPage | Placeholder |
| `/dashboard/billing` | BillingPage | Placeholder |
| `/dashboard/olt` | OLTMonitoringPage | Placeholder |
| `/dashboard/tickets` | TicketsPage | Placeholder |
| `/dashboard/inventory` | InventoryPage | Placeholder |
| `/dashboard/reports` | ReportsPage | Placeholder |
| `/dashboard/settings` | DashboardSettingsPage | Placeholder |

## Login Card Animation

- **Collapsed**: `width: 400px` — form panel only
- **Expanded**: `width: 640px` — form panel (400px) + social panel (240px) side by side
- **Animation**: explicit `animate={{ width: expanded ? 640 : 400 }}` on outer container, same duration (0.5s) and easing `[0.16, 1, 0.3, 1]` on inner panel — both grow/shrink in perfect sync
- **Social panel content**: fades in with `x: -8 → 0` after 0.2s delay once panel is mostly open
- **Expand trigger**: pill button below form with Sparkles icon, "3 more methods" label, animated ArrowRight, "3" badge indicator
- **Mobile** (<md): social options always shown inline below a divider (no expand on mobile)

## Sidebar

- Fixed left, `w-64` expanded / `w-16` collapsed, animated via Framer Motion
- Nav links with Lucide icons, active indicator bar via `usePathname()`
- Collapsed mode shows tooltip overlay on nav label hover
- Collapse/expand toggle at bottom
- State lifted to DashboardShell via SidebarContext

## Design System

- CSS variable-based theming: `--background`, `--foreground`, `--card`, `--muted`, `--border`, `--ring`
- 5 accent colors via `[data-accent="…"]`: blue, green, purple, pink, orange — sets `--primary`, `--primary-hover`, `--primary-light`, `--ring`
- Theme modes: light, dark, system (via next-themes)
- Accent persisted in localStorage under `accent-color`
- All components reference CSS variables — no hardcoded colors
- Custom Tailwind utilities: `btn-primary`, `btn-ghost`, `ring-focus`

## Conventions

## System Appearance

- A circular preview with a diagonal split (135°) — half `#ffffff` (Light), half `#0f172a` (Dark)
- Preview is purely visual; actual theme follows OS via next-themes `theme="system"`
- Selected state: accent-colored ring via `ring-2 ring-offset-2 ring-[var(--ring)]`
- Hover: `scale(1.1)` with smooth transition
- When System mode is active, the entire page background becomes a diagonal split (`linear-gradient(135deg, #f0f2f5 50%, #0f1115 50%)`) — half light gray, half dark charcoal — making the mode visually distinct from both pure Light and pure Dark

- Never access context directly — always through custom hooks with null checks
- Client components use `"use client"` directive
- UI primitives in `src/components/ui/` — no page-specific logic
- Feature modules in `src/features/`
- Layout components in `src/components/layout/`
- Styles use Tailwind v4 `@theme` directive for CSS variable mapping

## Next Steps

- Wire up authentication API in `src/services/`
- Add route protection / middleware for authenticated routes
- Build feature modules: subscribers, billing, OLT monitoring, tickets, inventory, reports
