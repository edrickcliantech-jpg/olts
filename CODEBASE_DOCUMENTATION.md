# OLT-API Codebase Documentation

## Project Overview

**OLT Manager** is an enterprise ISP management platform for managing OLT (Optical Line Terminal) devices, subscribers, billing, and network monitoring. It's a monorepo with separate `backend/` (Python/FastAPI) and `frontend/` (Next.js/React) directories.

---

## Tech Stack

### Backend
- **Framework**: FastAPI + Uvicorn
- **Database**: PostgreSQL (SQLAlchemy ORM)
- **Auth**: JWT (python-jose + bcrypt)
- **SSH**: Paramiko (via custom `ssh_manager`)
- **Config**: Pydantic Settings (`python-dotenv`)
- **Testing**: pytest + pytest-mock

### Frontend
- **Framework**: Next.js 16.2.9 (App Router, Turbopack)
- **UI**: React 19.2.4 + TypeScript 5
- **Styling**: Tailwind CSS v4 + CSS variables
- **Animation**: Framer Motion 12.42
- **Theme**: next-themes (light/dark/system)
- **Charts**: Recharts
- **Icons**: Lucide React
- **Utilities**: clsx, tailwind-merge, class-variance-authority

---

## Directory Structure

```
OLT-API/
├── backend/
│   ├── .env.example              # Environment template
│   ├── requirements.txt          # Python dependencies
│   ├── app/
│   │   ├── main.py               # FastAPI app entry, CORS, router registration
│   │   ├── database.py           # SQLAlchemy engine + session factory
│   │   ├── core/
│   │   │   ├── config.py         # Settings from .env
│   │   │   ├── auth.py           # JWT creation/verification, RBAC
│   │   │   ├── permissions.py    # Dynamic permission group queries
│   │   │   ├── scanner.py        # Dynamic permission discovery scanner
│   │   │   ├── ping.py           # ICMP ping utility (system ping command)
│   │   │   ├── ssh_manager.py    # SSH connection pool with release()
│   │   │   ├── telnet_manager.py # Telnet connection management
│   │   │   ├── ssh_terminal.py   # WebSocket-to-SSH bridge
│   │   │   └── telnet_terminal.py# WebSocket-to-Telnet bridge
│   │   ├── db/
│   │   │   └── models.py         # 8 SQLAlchemy models
│   │   ├── api/
│   │   │   ├── routes/
│   │   │   │   ├── auth.py       # Login/logout/profile
│   │   │   │   ├── olt.py        # OLT device management + ICMP ping
│   │   │   │   ├── onu.py        # ONU/ONT management
│   │   │   │   ├── alarms.py     # Alarm management
│   │   │   │   ├── terminal.py   # SSH/Telnet WebSocket terminal
│   │   │   │   ├── cli.py        # CLI command execution sessions
│   │   │   │   ├── admin.py      # User/command CRUD + OLT command test
│   │   │   │   ├── roles.py      # Roles, permissions, scan endpoints
│   │   │   │   └── updates.py    # WebSocket realtime event bus
│   │   │   └── models/           # Pydantic schemas
│   │   ├── services/
│   │   │   ├── olt_service.py    # OLT/ONU/Alarm business logic
│   │   │   └── command_executor.py # DB-driven command execution with auto-disconnect
│   │   └── drivers/
│   │       ├── base.py           # Abstract OLT driver
│   │       └── huawei/           # Huawei MA5683T driver
├── frontend/
│   ├── package.json
│   ├── DOCUMENTATION.md
│   ├── AGENTS.md
│   └── src/
│       ├── app/
│       │   ├── layout.tsx        # Root layout
│       │   ├── page.tsx          # Login entry
│       │   ├── (main)/           # Authenticated routes
│       │   │   ├── layout.tsx    # DashboardShell wrapper
│       │   │   ├── dashboard/
│       │   │   ├── graphs/
│       │   │   ├── subscribers/
│       │   │   ├── settings/
│       │   │   │   ├── accounts/     # User management
│       │   │   │   ├── authorization/ # Role management
│       │   │   │   ├── permissions/  # Permission management
│       │   │   │   └── scan/         # Permission discovery
│       │   │   └── ...
│       │   └── (auth)/
│       ├── components/
│       │   ├── layout/           # Sidebar, DashboardShell, CLIButton
│       │   ├── ui/               # Button, Card, Input, Modal, etc.
│       │   ├── auth/             # Login components, RouteGuard
│       │   ├── olt/              # OltList, CommandRunner, CommandTestInline, SSHTerminal, TelnetTerminal
│       │   └── graphs/           # Graph cards, OLTSelector
│       ├── services/             # API client functions
│       ├── hooks/                # useAuth, useSettings, useSidebar
│       ├── contexts/             # Auth, Theme, Accent contexts
│       ├── constants/            # NAV_ITEMS, ACCENT_COLORS
│       ├── types/                # TypeScript interfaces
│       └── lib/                  # cn() utility
├── scripts/                      # Build/run scripts
├── Graph_Section_Specification.txt
└── tree.txt
```

---

## Backend Architecture

### Database Models (`backend/app/db/models.py`)

| Model | Purpose |
|-------|---------|
| `Role` | RBAC roles with `full_access` flag |
| `Permission` | Permission codenames + group + description |
| `User` | User accounts with role + direct permissions |
| `BlacklistedToken` | JWT revocation list (jti-based) |
| `OLT` | OLT device config (host, port, connection_type, vendor, model) — **host is unique** |
| `OLTCommand` | Command sequences per OLT (JSON steps, connection_type) |
| `OLTCommandTest` | Command test results |
| `GraphConfig` | Per-OLT graph definitions |
| `CommandLog` | Audit log for executed CLI commands |
| `ScannedFeature` | Discovered features from code scanner |

**Key Relationships:**
- `Role` ↔ `Permission`: Many-to-many via `role_permissions`
- `User` ↔ `Permission`: Many-to-many via `user_permissions`
- `User.role` → string matching `Role.name`

### API Routes

**Prefix `/auth`:**
- `POST /auth/login` — JWT login
- `POST /auth/logout` — Revoke token
- `GET /auth/profile` — Current user profile
- `PUT /auth/profile` — Update profile
- `GET /auth/me/permissions` — Current user's effective permissions

**Prefix `/olt`:**
- `GET /olt/list` — List OLTs
- `GET /olt/info` — System info via `display version`
- `GET /olt/boards` — Board inventory
- `GET /olt/health` — CPU/memory/temperature
- `GET /olt/ping` — ICMP ping check (single OLT)
- `GET /olt/ping-all` — ICMP ping all OLTs (concurrent)
- `POST /olt/execute` — Raw CLI execution (blocked commands)
- `POST /olt/reboot` — OLT reboot with confirm flag
- `GET /olt/command-logs` — Paginated CLI audit trail
- `POST /olt/test-command` — Test command on unsaved OLT (SSH/Telnet, connection cleanup)
- `POST /olt/{id}/test` — Test connection to saved OLT (connection cleanup)
- `POST /olt` — Create OLT
- `PUT /olt/{id}` — Update OLT
- `DELETE /olt/{id}` — Delete OLT
- `GET /olt/graph-configs` — List graph configs
- `POST /olt/graph-configs` — Create graph config (admin)
- `PUT /olt/graph-configs/{id}` — Edit graph config (admin)
- `DELETE /olt/graph-configs/{id}` — Delete graph config (admin)
- `GET /olt/graph-configs/{id}/value` — Get single graph value
- `POST /olt/graph-configs/batch-value` — Get multiple graph values

**Prefix `/admin` (roles.py):**

| Method | Endpoint | Purpose |
|--------|----------|---------|
| GET | `/admin/permissions` | List all permissions |
| POST | `/admin/permissions` | Create permission |
| PUT | `/admin/permissions/{id}` | Update permission |
| DELETE | `/admin/permissions/{id}` | Delete permission |
| GET | `/admin/permission-groups` | List permission groups |
| GET | `/admin/permissions-with-status` | Permissions with stale/live status |
| POST | `/admin/scan/routes` | Scan navigation routes + backend guards |
| POST | `/admin/scan/buttons` | Scan frontend button permission checks |
| GET | `/admin/scanned-features` | Get all scanned features |
| GET | `/admin/roles` | List roles |
| POST | `/admin/roles` | Create role |
| PUT | `/admin/roles/{id}` | Update role |
| DELETE | `/admin/roles/{id}` | Delete role |
| PUT | `/admin/roles/{id}/permissions` | Set role permissions |

**Prefix `/admin` (admin.py):**

| Method | Endpoint | Purpose |
|--------|----------|---------|
| GET | `/admin/users` | List all users |
| POST | `/admin/users` | Create user |
| PUT | `/admin/users/{id}` | Update user |
| PUT | `/admin/users/{id}/role` | Change user role |
| PUT | `/admin/users/{id}/permissions` | Set user direct permissions |
| DELETE | `/admin/users/{id}` | Delete user |
| GET | `/admin/all-commands` | List all OLT commands |
| GET | `/admin/commands/{id}` | Get single command |
| POST | `/admin/commands` | Create command |
| PUT | `/admin/commands/{id}` | Update command |
| DELETE | `/admin/commands/{id}` | Delete command |
| POST | `/admin/commands/{id}/test` | Test command on OLT (connection cleanup) |

**WebSocket endpoints:**

| Endpoint | Purpose |
|----------|---------|
| `WS /ws/terminal/{olt_id}` | Interactive SSH terminal (token auth) |
| `WS /ws/ssh-test` | SSH test terminal (token auth) |
| `WS /ws/telnet` | Interactive Telnet terminal (token auth) |
| `WS /ws/updates` | Realtime event bus (users/roles/permissions changes) |

### Authentication & Authorization

**JWT Flow:**
1. `POST /auth/login` with username/password
2. Returns JWT with `sub`, `id`, `role`, `display_name`, `avatar_url`, `jti`, `exp`
3. Token stored in localStorage as `auth_token`
4. Frontend sends `Authorization: Bearer <token>` header

**Authorization:**
- `get_current_user()` — Extracts user from JWT or dev mode
- `has_full_access(role, db)` — Checks if role has `full_access=True`
- `get_user_permissions(user_id, db)` — Returns union of role permissions + direct user permissions
- `require_permission(permission)` — FastAPI dependency that raises 403 if missing

**Dev Mode:**
- `AUTH_ENABLED=false` — Skips JWT validation, auto-creates dev user
- First DB user is returned as current user
- No token required

---

## ICMP Ping (`backend/app/core/ping.py`)

The OLT status ping uses real ICMP echo (system `ping` command) instead of SSH/Telnet connections.

```python
def icmp_ping(host: str, timeout_ms: int = 1000) -> bool:
    """Send a single ICMP ping. Returns True if reply received."""
    # Windows: ping -n 1 -w 1000 <host>
    # Linux/Mac: ping -c 1 -W 1 <host>
```

**Endpoints:**
- `GET /olt/ping?olt_id=X` — Pings single OLT, returns `{ online: boolean }`
- `GET /olt/ping-all` — Pings all OLTs concurrently via `asyncio.gather`, returns `{ olt_id: boolean }`

**Why ICMP instead of SSH/Telnet:**
- SSH/Telnet connections consume OLT session slots (max ~5-8)
- ICMP ping doesn't open sessions — OLT remains accessible from CMD/other tools
- Faster concurrent checks via `asyncio.to_thread`

---

## SSH/Telnet Connection Lifecycle

### Problem (Fixed)
SSH connections were pooled in `SSHManager._connections` dict and **never released** after command execution. This locked OLT sessions, preventing manual SSH login from CMD.

### Solution
All command execution endpoints now close connections after use:

```
┌─────────────────────────────────────────────────────┐
│  1. get_connection() → creates/reuses SSH session   │
│  2. execute commands                                │
│  3. release() → closes + removes from pool          │
└─────────────────────────────────────────────────────┘
```

**SSHManager methods:**
- `get_connection(host, port, user, pass)` — Returns pooled or new connection
- `release(host, port, user)` — Closes and removes from `_connections` dict

**Connection cleanup in endpoints:**
| Endpoint | Cleanup Method |
|----------|---------------|
| `POST /olt/test-command` | `finally: ssh_manager.release()` / `conn.close()` |
| `POST /olt/{id}/test` | `finally: ssh_manager.release()` |
| `POST /admin/commands/{id}/test` | `executor.disconnect()` in `finally` |
| `CommandExecutor._execute_ssh()` | `self.disconnect()` in `finally` |
| `TelnetManager.execute_sequence()` | `conn.close()` in `finally` |

**CommandExecutor lifecycle:**
```python
executor = CommandExecutor(db, olt)
try:
    result = executor.execute(command_type)
finally:
    executor.disconnect()  # Releases SSH connection
```

---

## OLT Commands System

### Command Configuration (`/settings/olt-config/commands`)

Commands are stored in `OLTCommand` table with JSON `command_sequence`:

```json
[
  {"cmd": "root", "desc": "SSH username"},
  {"cmd": "password123", "desc": "SSH password"},
  {"cmd": "enable", "desc": "Enable mode"},
  {"cmd": "config", "desc": "Config mode"}
]
```

**Fields:**
- `command_type` — e.g., "login", "get_version", "get_onus"
- `connection_type` — "ssh" or "telnet" (segregated)
- `command_sequence` — JSON array of `{cmd, desc}` steps
- `olt_id` — Linked OLT (null = unassigned, available for linking)
- `is_active` — Enable/disable

### Credential Extraction

Credentials are extracted from command sequence:
- **Step 0** = SSH/Telnet username
- **Step 1** = SSH/Telnet password
- **Step 2+** = Actual commands executed on OLT

```python
# _get_command_credentials() in olt.py, cli.py, terminal.py
seq = json.loads(cmd.command_sequence)
steps = [s for s in seq if s.get("cmd")]
username = steps[0].get("cmd", "")
password = steps[1].get("cmd", "")
```

### OLT-Command Association

When adding an OLT (`/settings/olt-config/olts`):
1. Fill Name, Location, IP (all required)
2. Select Connection Type (SSH/Telnet)
3. Select a Command (required) — dropdown filtered by connection_type
4. Test auto-runs when all fields filled
5. Save button only enabled after successful test

**Unique Constraint:** One OLT per IP address (`UNIQUE(host)`). Cannot add same IP twice.

**Form Lock During Test:** All form fields (Name, Location, IP, Port, Connection, Commands) are disabled while a test is running. The AbortController in `CommandTestInline` prevents stale results from being applied.

### Test Command Flow

```
Frontend: CommandTestInline auto-runs
    ↓
POST /olt/test-command { host, port, connection_type, command_type, command_sequence }
    ↓
Backend: Finds matching OLTCommand (filtered by connection_type)
    ↓
Extracts username/password from sequence steps 0,1
    ↓
SSH: ssh_manager.get_connection() → execute commands → release()
Telnet: telnet_manager.get_connection() → execute commands → conn.close()
    ↓
Returns { success, output, vendor, model }
```

---

## Frontend Architecture

### Navigation System (`src/constants/navigation.ts`)

```typescript
export const NAV_ITEMS: NavItem[] = [
  { label: "Dashboard", href: "/dashboard", permission: "view_dashboard" },
  { label: "Subscribers", href: "/subscribers", permission: "view_subscribers",
    children: [
      { label: "Unconfigured", href: "/subscribers/unconfigured", permission: "view_subscribers" },
      { label: "Configured", href: "/subscribers/configured", permission: "view_subscribers" },
    ],
  },
  { label: "Graphs", href: "/graphs", permission: "view_graphs" },
  { label: "Events", href: "/events", permission: "view_events" },
  { label: "Diagnostics", href: "/diagnostics", permission: "view_diagnostics" },
  { label: "Reports", href: "/reports", permission: "view_reports",
    children: [
      { label: "Daily Reports", href: "/reports/daily", permission: "view_reports" },
      { label: "Monthly Reports", href: "/reports/monthly", permission: "view_reports" },
      { label: "Annual Reports", href: "/reports/annual", permission: "view_reports" },
    ],
  },
  { label: "Settings", href: "/settings", permission: "view_settings",
    children: [
      { label: "Accounts", children: [
        { label: "Users", href: "/settings/accounts", permission: "manage_users" },
        { label: "Authorization", href: "/settings/authorization", permission: "manage_roles" },
        { label: "Permissions", href: "/settings/permissions", permission: "manage_roles" },
        { label: "Discovery", href: "/settings/scan", permission: "manage_roles" },
      ]},
    ],
  },
];
```

### Sidebar Permission Filtering

The sidebar filters nav items based on user permissions:

```typescript
const canAccess = (permission?: string) => {
  if (!permission) return true;
  return fullAccess || permissions.includes(permission);
};

const hasVisibleChild = (children: NavChild[]) => {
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
```

### Settings Pages

**Accounts (`/settings/accounts`):**
- User CRUD operations
- Search, filter by role, sort by ID/created_at
- Create user with username, password, display_name, email, role
- Edit user details
- Password visibility toggle
- Delete with confirmation dialog

**Authorization (`/settings/authorization`):**
- Role CRUD operations
- Create/edit roles with name, description, full_access toggle
- Assign permissions to roles via checkboxes
- Cannot modify system roles
- Delete with confirmation

**Permissions (`/settings/permissions`):**
- List all permissions with Added/Discovered status
- Create new permission with codename, description, group
- Group dropdown populated from:
  - Existing permissions in DB
  - Scanned features from discovery
- Edit/delete permissions
- Unique codename validation
- Groups become unavailable when all permissions in that group are deleted

**Discovery (`/settings/scan`):**
- Two-panel layout:
  - **Routes Discovery** — scans `navigation.ts` + backend guards
  - **UI Permission Discovery** — scans frontend code for permission checks
- Each scan independently triggers:
  1. Backend scans code
  2. Saves to `scanned_features` table with `feature_type`
  3. Returns results categorized by type
- Results show:
  - **Added** (green) — permission exists in DB
  - **Discovered** (indigo) — new, can be added with "+ Add"
- "+ Add" creates permission in DB and refreshes permissions list

---

## Permission Scanner (`backend/app/core/scanner.py`)

### Two Independent Scans

**1. `scan_routes()`**
- Reads `frontend/src/constants/navigation.ts`
- Extracts all nav items with their permission requirements
- Scans `backend/app/api/routes/*.py` for `require_permission(...)` guards
- Returns list with `feature_type="route"` or `"backend"`

**2. `scan_buttons()`**
- Scans entire `frontend/` directory (excludes node_modules, .next, etc.)
- Uses regex patterns to find permission checks:
  - `permissions.includes("...")`
  - `canAccess("...")`
  - `has_permission("...")`
  - `require_permission("...")`
  - And more
- Returns list with `feature_type="button"`

### Group Inference

Groups are automatically inferred from permission codenames:
- `dashboard` → Dashboard
- `subscriber` → Subscribers
- `billing` → Billing
- `olt` → OLT
- `graph` → Graphs
- `event` → Events
- `diagnostic` → Diagnostics
- `report` → Reports
- `setting`/`user`/`role` → Settings
- `cli`/`command` → CLI
- `auth` → Authentication
- `alarm` → Alarms
- `terminal` → Terminal
- `admin` → Administration

---

## Permission Flow

### Discovery → Enforcement Flow

```
1. Admin clicks "Discover" in Settings > Discovery
   ↓
2. Backend scanner runs (routes or buttons)
   ↓
3. Results saved to scanned_features table
   ↓
4. Frontend shows results with Added/Discovered status
   ↓
5. Admin clicks "+ Add" on Discovered items
   ↓
6. Permission created in permissions table
   ↓
7. Permission appears in group dropdown for new permissions
   ↓
8. Admin assigns permission to role in Authorization page
   ↓
9. Frontend sidebar shows/hides items based on user permissions
   ↓
10. Backend endpoints enforce permissions via require_permission()
```

### Permission Enforcement

**Frontend:**
- `useAuth()` hook provides `permissions` array
- Sidebar checks `canAccess(permission)` before showing nav items
- Group dropdown in Permissions page only shows groups from scanned features

**Backend:**
- `require_permission("...")` used as FastAPI dependency
- Checks `get_user_permissions(user_id, db)` 
- Returns 403 if permission missing
- `full_access=True` bypasses all checks

---

## Database Schema

### Tables

| Table | Purpose |
|-------|---------|
| `roles` | Role definitions with `full_access` flag |
| `permissions` | Permission codenames with group + description |
| `role_permissions` | Many-to-many: roles ↔ permissions |
| `users` | User accounts with role + password hash |
| `user_permissions` | Many-to-many: users ↔ permissions (direct grants) |
| `blacklisted_tokens` | JTI-based token revocation |
| `olts` | OLT device configurations — **host is unique** (one entry per physical device) |
| `olt_commands` | Command sequences per OLT (JSON steps, connection_type, command_type) |
| `olt_command_tests` | Command test results |
| `graph_configs` | Custom graph definitions per OLT |
| `command_logs` | CLI execution audit trail |
| `scanned_features` | Discovered permissions from code scanner |

### Migrations

`init_db()` in `main.py` handles auto-migrations:
- Creates `graph_configs` if missing
- Adds `"group"` column to `permissions` if missing
- Adds `full_access` column to `roles` if missing
- Adds `frontend_routes`, `backend_files`, `feature_type` to `scanned_features` if missing

---

## Design System

### Colors/Themes
- CSS variables: `--background`, `--foreground`, `--card`, `--muted`, `--border`, `--ring`, `--primary`, `--primary-hover`, `--primary-light`
- 5 accent colors via `[data-accent="..."]`: blue, green, purple, pink, orange
- Theme modes: light, dark, system (via next-themes)
- Accent persisted in localStorage

### Scrollbar Styles
- `.thin-scrollbar` — 4px width, transparent thumb, shows on hover
- `.no-scrollbar` — completely hidden

---

## Configuration

### Environment Variables (`.env`)

| Variable | Default | Purpose |
|----------|---------|---------|
| `OLT_HOST` | 192.168.1.1 | OLT device IP |
| `OLT_PORT` | 22 | SSH port |
| `OLT_USERNAME` | root | SSH username |
| `OLT_PASSWORD` | - | SSH password |
| `APP_DEBUG` | true | Debug mode |
| `AUTH_ENABLED` | false | Enable JWT auth |
| `SECRET_KEY` | dev-secret-key | JWT signing key |
| `DATABASE_URL` | postgresql://... | PostgreSQL connection |

### Backend Settings
- Port: 8001
- CORS: `http://localhost:3000`, `http://127.0.0.1:3000`
- Uploads dir: `backend/uploads/`

---

## Key Architecture Decisions

### 100% Dynamic Permissions
- No hardcoded permission definitions
- Permissions are discovered from code via scanner
- Stored in DB and queried dynamically
- `get_permission_groups()` queries DB instead of hardcoded dict
- Initial admin role created without pre-seeded permissions

### Two-Type Scanner
- **Routes**: Navigation items + backend route guards
- **Buttons**: Frontend UI permission checks (`permissions.includes`, `canAccess`, etc.)
- Stored separately in DB with `feature_type` column
- Frontend shows them in separate panels

### Permission Status
- **Added** (green) — permission exists in DB
- **Discovered** (indigo) — found by scanner, not yet in DB

### Group Management
- Groups inferred from permission codenames
- Group dropdown only shows groups that have no permissions (unless editing)
- Deleting last permission in a group removes group from dropdown
