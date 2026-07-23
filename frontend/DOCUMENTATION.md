# OLT Manager — ISP Management Frontend

## Overview

Enterprise ISP management platform for OLT, subscribers, billing, and network monitoring. Built with **Next.js 16.2.9**, **React 19**, **TypeScript 5**, and **Tailwind CSS v4**. Features glassmorphism design, animated background system, theme/accent customization, and a responsive dashboard shell.

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | Next.js 16.2.9 (App Router, Turbopack) |
| UI Library | React 19.2.4 |
| Language | TypeScript 5 |
| Styling | Tailwind CSS v4 (`@import "tailwindcss"`) |
| Animation | Framer Motion 12.42 |
| Theme | next-themes 0.4.6 (light/dark/system) |
| Icons | Lucide React 1.21 |
| Utilities | clsx, tailwind-merge, class-variance-authority |
| Fonts | Geist Sans + Geist Mono (via `next/font/google`) |

---

## Project Structure

```
frontend/
  src/
    app/                          # Next.js App Router pages
      globals.css                 # Tailwind v4 entry, CSS variables, utilities
      layout.tsx                  # Root layout: fonts, Providers wrapper
      page.tsx                    # Entry — renders LoginPage
      (dashboard)/                # Route group — shared DashboardShell layout
        layout.tsx                # Wraps all dashboard routes
        dashboard/
          page.tsx                # /dashboard — overview placeholder
        subscriber/
          page.tsx                # /subscriber — placeholder
        billing/
          page.tsx                # /billing — placeholder
        olt/
          page.tsx                # /olt — placeholder
        ticket/
          page.tsx                # /ticket — placeholder
        inventory/
          page.tsx                # /inventory — placeholder
        report/
          page.tsx                # /report — placeholder
        settings/
          page.tsx                # /settings — placeholder

    components/
      auth/                       # Authentication components
        LoginCard.tsx             # Expandable card (400↔640px), Framer Motion width
        LoginForm.tsx             # Email/password form, validation, loading state
        LoginHeader.tsx           # Logo + app name + subtitle, staggered entrance
        LoginSocial.tsx           # Google/GitHub/Microsoft buttons, blur→sharp
        RouteGuard.tsx            # Auth-protected route wrapper, redirects to login
        index.ts                  # Re-exports

      layout/                     # Layout components
        DashboardShell.tsx        # Sidebar + main content, SidebarContext provider
        Sidebar.tsx               # Fixed sidebar, w-64/w-16, nav links, tooltips
        CLIButton.tsx             # Floating CLI terminal (bottom-right), POST /olt/execute

      olt/                        # OLT management components
        OltList.tsx               # OLT CRUD table + create/edit modal with validation
        CommandTestInline.tsx     # Inline command test with auto-run, test status display
        SSHTerminal.tsx           # WebSocket SSH terminal (xterm.js)
        TelnetTerminal.tsx        # WebSocket Telnet terminal (xterm.js)
        index.ts                  # Re-exports

      graphs/                     # Graph components
        GraphCard.tsx             # Dynamic graph card (CPU, memory, temperature, etc.)
        OLTSelector.tsx           # OLT multi-select dropdown with checkboxes
        index.ts                  # Re-exports

      settings/                   # Settings components
        SettingsPanel.tsx         # Floating button + expandable panel, theme+accent
        index.ts                  # Re-exports

      ui/                         # Reusable primitives (0 page-specific logic)
        Button.tsx                # 4 variants, 3 sizes, loading spinner
        Card.tsx                  # Card/Header/Content/Footer, glass styling
        Divider.tsx               # Horizontal divider, optional label
        Input.tsx                 # Styled input, label, error state, glass
        Modal.tsx                 # Modal dialog with backdrop, Framer Motion animations
        Label.tsx                 # Label primitive
        index.ts                  # Re-exports

    constants/
      index.ts                    # APP_NAME, APP_SUBTITLE, ACCENT_COLORS, STORAGE_KEYS, IDs
      navigation.ts               # NAV_ITEMS — 8 dashboard nav entries

    contexts/
      AccentContext.ts            # Accent color context definition
      SettingsContext.ts          # Theme settings context definition
      SidebarContext.ts           # Sidebar collapse state context

    features/
      authentication/             # Feature module
        LoginPage.tsx             # Full login page: background effects, animations, layout
        index.ts                  # Re-exports

    hooks/
      useAccent.ts                # Accent context hook with null check
      useSettings.ts              # Settings context hook with null check
      useSidebar.ts               # Sidebar context hook with null check

    lib/
      utils.ts                    # cn() — clsx + tailwind-merge

    providers/
      AccentProvider.tsx          # Accent state + localStorage + data-accent attribute
      Providers.tsx               # Composition: ThemeProvider > AccentProvider > SettingsProvider
      SettingsProvider.tsx        # Theme state, updateTheme, isOpen panel state
      index.ts                    # Re-exports

    types/
      index.ts                    # ThemeMode, AccentColor, Settings, LoginFormData, User
```

---

## Design System

### CSS Variables

All colors are CSS custom properties — no hardcoded colors in components.

| Variable | Light | Dark | Description |
|----------|-------|------|-------------|
| `--background` | `#f0f2f5` | `#0f1115` | Page background |
| `--foreground` | `#09090b` | `#fafafa` | Text color |
| `--card` | `rgba(255,255,255,0.55)` | `rgba(24,24,27,0.25)` | Glass card bg |
| `--card-foreground` | `#09090b` | `#fafafa` | Card text |
| `--muted` | `rgba(0,0,0,0.04)` | `rgba(255,255,255,0.04)` | Muted bg |
| `--muted-foreground` | `#6b7280` | `#9ca3af` | Muted text |
| `--border` | `rgba(0,0,0,0.07)` | `rgba(255,255,255,0.08)` | Borders |
| `--ring` | `#3b82f6` | `#3b82f6` | Focus ring |
| `--primary` | varies | varies | Accent (set by data-accent) |
| `--primary-hover` | varies | varies | Accent hover |
| `--primary-light` | varies | varies | Accent light bg |

### Accent Colors

5 accent colors via `[data-accent="blue|green|purple|pink|orange"]` on `<html>`:

| Accent | Primary | Hover | Light |
|--------|---------|-------|-------|
| Blue | `#3b82f6` | `#2563eb` | `#dbeafe` |
| Green | `#10b981` | `#059669` | `#d1fae5` |
| Purple | `#8b5cf6` | `#7c3aed` | `#ede9fe` |
| Pink | `#ec4899` | `#db2777` | `#fce7b3` |
| Orange | `#f97316` | `#ea580c` | `#ffedd5` |

### Glassmorphism

The `@utility glass` class provides `backdrop-filter: blur(24px) saturate(1.5)`. Applied to: Card, Input, Sidebar, SettingsPanel, expand button.

Dark mode adds `dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]` for a subtle top-edge highlight on glass surfaces.

---

## Component Documentation

### LoginPage (`src/features/authentication/LoginPage.tsx`)

The main login page. Renders the full-screen layout with:

- **Background effects div** (`-z-10`, pointer-events-none):
  - Gradient overlay (`via-[var(--primary)]/2`)
  - 3 pulsing blur orbs (Framer Motion keyframes, 8s/10s/12s cycles)
  - **Crossing laser beams**: Two 1.5px diagonal lines at 42°/-42° with blur+glow, pulsing opacity, center crossing dot
  - **OLT CLI terminal** (top-36, right-[15%]): Randomly generated CLI session cycling every 320ms, 14 commands/outputs, emerald text, blinking cursor
  - **Globe network visualization** (SVG, left side, viewBox 0-100): 15 dots, 20 arcs, latitude/longitude grid, animated pulsing
  - **Network topology** (SVG, right side): 8 nodes, 12 connecting lines, floating y-motion
  - **Dot grid pattern** (radial-gradient, 24px spacing)
- **Header**: Status dot (ping) + "OLT Manager v1.0"
- **Main**: Centered LoginCard
- **Footer**: Copyright text (fade-in on mount)
- **SettingsPanel**: Floating gear button (top-right)
- **System mode diagonal split**: When `theme === "system"`, a clip-path polygon div creates a dark/light diagonal split background. `isolation: isolate` on root div for proper stacking context.

### LoginCard (`src/components/auth/LoginCard.tsx`)

Expandable login card with animated width transition.

- **Width**: Collapsed 400px (varies 320-520 by viewport), Expanded 640px (varies 480-840)
- **Responsive widths** computed via lazy `useState(getWidths)` — runs once at mount, no resize tracking
- **Form panel**: `flex-1 min-w-0` — fills remaining space, shrinks when social panel opens
- **Social panel**: Framer Motion `animate={{ width: expanded ? expanded*0.375 : 0 }}` — pixel-exact, same 0.5s easing as outer container
- **Expand trigger**: Pill button below form ("3 more methods"), Sparkles icon, animated ArrowRight, "3" badge indicator. Transitions to X icon when expanded.
- **Mobile** (<md): Social options always shown inline below divider
- **Hydration safety**: `suppressHydrationWarning` on motion.div (width differs between SSR default 400px and client viewport-based value)

### LoginForm (`src/components/auth/LoginForm.tsx`)

- Email + password fields
- Show/hide password toggle (Eye/EyeOff icons)
- Validation: email format, password length >= 6
- Loading state with spinner (1.5s simulated API call)
- "Forgot password?" link
- Framer Motion entrance (opacity + y)

### LoginHeader (`src/components/auth/LoginHeader.tsx`)

- Logo icon in primary-colored rounded box with pulsing glow
- APP_NAME title + APP_SUBTITLE subtitle
- Staggered Framer Motion entrance

### LoginSocial (`src/components/auth/LoginSocial.tsx`)

- Google, GitHub, Microsoft buttons
- Staggered blur→sharp entrance with x-offset
- Hover: scale 1.03 + primary border glow

### SettingsPanel (`src/components/settings/SettingsPanel.tsx`)

- **Gear button**: Fixed top-right, pulsing scale `[1, 1.04, 1]` over 3s. Gear icon spins continuously (360°/6s) when closed, snaps to 45° when open
- **Backdrop**: `bg-black/20 backdrop-blur-sm` overlay when open
- **Panel**: Glass card with 3 theme buttons (Light/Dark/System) + 5 accent color swatches
- **System preview**: Diagonal split circle (`#ffffff / #0f172a`), accent ring on select
- **Animations**: Framer Motion scale+fade entrance/exit (0.2s)

### Sidebar (`src/components/layout/Sidebar.tsx`)

- Fixed left, `w-64` / `w-16`, animated via Framer Motion `layout`
- Glass styling with border
- Logo + APP_NAME in header
- 8 nav links with Lucide icons, active indicator bar via `usePathname()`
- Collapsed mode: tooltip overlay on nav label hover
- Collapse/expand toggle at bottom with PanelLeftClose/PanelLeft icons

### DashboardShell (`src/components/layout/DashboardShell.tsx`)

- Provides SidebarContext
- Renders `<Sidebar />` + `<main>` with dynamic margin (`ml-16` / `ml-64`)

### UI Primitives (`src/components/ui/`)

| Component | Props | Features |
|-----------|-------|----------|
| Button | variant, size, loading, disabled | 4 variants (primary/ghost/outline/link), 3 sizes, loading spinner, Framer Motion hover/tap |
| Card | HTMLAttributes | Glass border+background, rounded-xl, shadow, inset highlight in dark mode |
| CardHeader | HTMLAttributes | flex-col, space-y |
| CardContent | HTMLAttributes | padded content |
| CardFooter | HTMLAttributes | flex row, padded |
| Divider | label (optional) | Horizontal line, optional centered label |
| Input | label, error, InputHTMLAttributes | Glass border+background, label above, error state below, Framer Motion whileFocus scale |
| Label | LabelHTMLAttributes | text-sm font-medium |

---

## Animation System

### Framer Motion Usage

| Animation Type | Elements | Technique |
|---------------|----------|-----------|
| Page entrance | LoginCard, header, footer | `initial` + `animate` with staggered delays |
| Pulsing glow | 3 blur orbs, center crossing dot, gear button | `animate` keyframe arrays, `repeat: Infinity` |
| Card expand | LoginCard outer div | `animate={{ width }}` with custom easing `[0.16, 1, 0.3, 1]`, 0.5s |
| Social panel | Panel width + content | Width: Framer Motion same timing as outer. Content: opacity+x with 0.2s delay |
| Settings panel | Panel + backdrop | `AnimatePresence` with scale+fade |
| Gear spin | Settings icon | Continuous rotation when closed, snap to 45° when open |
| Terminal | CLI lines | Opacity+x stagger on cycle key change, 320ms interval |
| Laser beams | 2 diagonal lines + center dot | Opacity keyframes, 4s/5s cycles, independent timing |
| Globe + topology | SVG dots, lines, arcs | Opacity/radius keyframes, staggered delays, floating y-motion |

### Entrance Sequence

1. Background gradient + laser beams + globe + topology (instantly visible, animated)
2. Header status dot (0.1s delay, fade+x)
3. LoginCard (0s delay, opacity+scale+width on mount)
4. LoginForm (0.2s delay, opacity+y)
5. Expand button (0.5s delay, opacity)
6. Footer (0.8s delay, opacity)
7. Terminal lines (0.8s + 0.3s per line, opacity+x)

---

## State Management

### Provider Hierarchy

```
ThemeProvider (next-themes)
  └── AccentProvider
      └── SettingsProvider
          └── SidebarContext.Provider (in DashboardShell)
```

### Contexts

| Context | State | Provided By | Hook |
|---------|-------|-------------|------|
| AccentContext | accent, setAccent | AccentProvider | useAccent() |
| SettingsContext | settings, updateTheme, updateAccent, isOpen, setIsOpen | SettingsProvider | useSettings() |
| SidebarContext | collapsed, setCollapsed | DashboardShell | useSidebar() |

### State Flow

- **Theme**: next-themes manages `<html class="dark">`. SettingsProvider wraps `setTheme` from next-themes.
- **Accent**: Stored in localStorage (`accent-color`). AccentProvider sets `data-accent` attribute on `<html>`.
- **Settings panel open/close**: Local state in SettingsProvider.
- **Sidebar collapse**: State in DashboardShell, passed via SidebarContext.
- **LoginCard expand**: Local state in LoginCard.
- **Terminal cycle**: Local state in LoginPage (termCount, termCycle, termLines).

---

## Routes

| Path | Component | Status |
|------|-----------|--------|
| `/` | LoginPage | Built |
| `/dashboard` | DashboardOverview | Placeholder |
| `/subscriber` | SubscriberPage | Placeholder |
| `/billing` | BillingPage | Placeholder |
| `/olt` | OLTMonitoringPage | Placeholder |
| `/ticket` | TicketPage | Placeholder |
| `/inventory` | InventoryPage | Placeholder |
| `/report` | ReportPage | Placeholder |
| `/settings` | SettingsPage | Built |
| `/settings/olt-config/olts` | OltList | Built |
| `/settings/olt-config/commands` | CommandsPage | Built |
| `/settings/authorization` | RolesPermissions | Built |
| `/settings/scan` | ScanPage | Built |

---

## OLT Management Components

### OltList (`src/components/olt/OltList.tsx`)

OLT CRUD table with create/edit modal. Handles OLT device configuration including connection type, command selection, and inline connection testing.

**Features:**
- Table view with connection type badges (SSH/Telnet), vendor, status
- Inline status indicator (green dot = online, red = offline)
- Create/Edit modal with form validation
- Delete confirmation dialog
- `ConnectionTypeSelector` — radio buttons for SSH/Telnet selection
- `CommandTestInline` — embedded command test component

**Form Validation (`isFormValid`):**
- IP Address: Required, 4 complete octets (e.g., `192.168.1.1`)
- Name: Required (marked with `*`)
- Location: Required (marked with `*`)
- Command: Required, dropdown filtered by `connection_type`
- Test: Must pass before save enabled
- Save button: `disabled={!isFormValid}`

**Unique Constraint:** One OLT per IP address. Cannot add same IP twice.

**Form Lock During Test:** All fields (Name, Location, IP, Port, Connection, Commands) are `disabled={testingCommand}` while a test is running. Prevents switching connection type or editing fields mid-test.

**AbortController:** `CommandTestInline` uses `AbortController` + `cancelled` flag in `useEffect` cleanup. When component unmounts (switching connection type/command), the in-flight test is aborted and `onResult` never fires on the stale parent.

**Command Dropdown:**
- Filtered by `connection_type` (SSH commands for SSH, Telnet for Telnet)
- Changing connection type clears selected command and test result
- Commands fetched from `GET /admin/all-commands`

### CommandTestInline (`src/components/olt/CommandTestInline.tsx`)

Inline command test component embedded in the OLT form. Tests commands on unsaved OLT devices.

**Features:**
- Auto-runs when all form fields are filled (IP, Name, Location, Command)
- Does NOT auto-run when form is incomplete
- Shows test status: pending (spinner), success (green), failure (red)
- Displays vendor, model, output on success
- Error message on failure
- Manual "Test" button to re-run

**Props:**
- `onStart` — Called when test begins (sets `testingCommand = true` in parent)
- `onResult` — Called when test completes (sets result + `testingCommand = false`)

**AbortController:** Uses `useEffect` cleanup to cancel in-flight requests when component unmounts. Prevents stale `onResult` from firing on unmounted parent.

**Test Label:** Shows `telnet {host} {port}` for Telnet, `ssh -p {port} {username}@{host}` for SSH.

**API Call:** `POST /olt/test-command` with `{ host, port, connection_type, command_type, command_sequence }`

**Connection Cleanup:**
- Backend closes SSH/Telnet connections after test completes
- OLT session slots freed immediately

### SSHTerminal (`src/components/olt/SSHTerminal.tsx`)

WebSocket-based SSH terminal for interactive OLT sessions. Uses xterm.js for terminal rendering.

**WebSocket:** `ws://localhost:8000/ws/terminal/{olt_id}?token={jwt}`

### TelnetTerminal (`src/components/olt/TelnetTerminal.tsx`)

WebSocket-based Telnet terminal for interactive OLT sessions. Uses xterm.js for terminal rendering.

**WebSocket:** `ws://localhost:8000/ws/telnet?token={jwt}`

### GraphCard (`src/components/graphs/GraphCard.tsx`)

Dynamic graph card that fetches and displays OLT metrics (CPU, memory, temperature, etc.).

### OLTSelector (`src/components/graphs/OLTSelector.tsx`)

Multi-select dropdown for choosing which OLTs to display on graph cards. Shows checkboxes with OLT names and connection types.

---

## Key Architectural Decisions

1. **CSS variable theming** — All components reference `var(--primary)`, `var(--foreground)`, etc. No hardcoded colors. Theme toggle swaps CSS class, which updates variables globally.

2. **Glassmorphism** — Semi-transparent cards with backdrop blur. Dark mode uses lower opacity (0.25) so animated background shows through. `saturate(1.5)` for richer color.

3. **Context isolation** — Never access context directly; always through custom hooks with null guards that throw descriptive errors.

4. **Feature-based folder structure** — Page-specific logic lives in `src/features/`. Reusable components in `src/components/`. No page logic in UI primitives.

5. **LoginCard expand animation** — Both outer container width and social panel width animated by Framer Motion with identical timing (0.5s, `[0.16,1,0.3,1]`). Form panel `flex-1` stays constant width, so its content never reflows.

6. **Responsive widths** — Computed once at mount via lazy `useState` initializer (no `useEffect`, no resize tracking). Triggered by `window.innerWidth` with SSR guard.

7. **Dynamic OLT CLI terminal** — `generateTermSession()` randomly picks 3-5 scenarios from 14 command types with random parameters. New session generated each cycle. No two cycles are identical.

8. **System mode diagonal split** — Uses `clip-path: polygon(0 0, 100% 0, 0 100%)` instead of linear-gradient for exact corner-to-corner division on any aspect ratio. `isolation: isolate` on root div establishes proper stacking context.

9. **Hydration safety** — `suppressHydrationWarning` on elements where SSR/CLI width values differ. Framer Motion initial styles with inline numbers vs strings handled via suppression.

10. **SVG animation best practices** — Use `r` attribute animation instead of CSS `scale` for SVG circles (SVG default `transform-origin` is `(0,0)`, not element center).

---

## Build & Development

```bash
# Install dependencies
npm install

# Development server (Turbopack)
npm run dev

# Production build
npm run build

# Start production server
npm start

# Lint
npm run lint
```

Build output (12 routes, all static):
```
Route (app)
┌ ○ /
├ ○ /_not-found
├ ○ /dashboard
├ ○ /dashboard/billing
├ ○ /dashboard/inventory
├ ○ /dashboard/olt
├ ○ /dashboard/reports
├ ○ /dashboard/settings
├ ○ /dashboard/subscribers
└ ○ /dashboard/tickets
```

---

## Next Steps

- ~~Wire up authentication API in `src/services/`~~ ✓ Built
- ~~Add route protection / middleware for authenticated routes~~ ✓ Built (RouteGuard)
- ~~Build OLT management module~~ ✓ Built (OltList, CommandTestInline, SSHTerminal, TelnetTerminal)
- Build feature modules: subscribers, billing, tickets, inventory, reports
- Replace placeholder SVG logo with actual OLT Manager logo
- Add responsive design for mobile devices
- Implement WebSocket reconnection logic for SSH/Telnet terminals
