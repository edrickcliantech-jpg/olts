# AI Coordination File

## Purpose
This file provides instructions and coordination for AI assistants working on this project.

## Project Overview
- **Project Name**: OLT-API
- **Working Directory**: C:\Users\Edrick\Desktop\OLT-API
- **Platform**: Windows

## AI Roles

### Lead AI (Backend/Architecture)
- **Role**: Lead Developer
- **Responsibilities**:
  - Backend architecture and API design
  - System design decisions
  - Code review and quality control
  - Task delegation and coordination
  - Database and server logic

### Frontend AI
- **Role**: Frontend Developer
- **Responsibilities**:
  - UI/UX implementation
  - Client-side components
  - Frontend state management
  - API integration from frontend side
  - Styling and responsive design

## Task Separation
- Backend AI handles: API routes, database, server logic, authentication, middleware
- Frontend AI handles: React/Vue/Angular components, CSS, client-side logic, API calls

## Communication Protocol
- **Primary Communication**: Use `coordinate.txt` for all inter-agent task coordination
- Frontend AI should notify Lead AI before API changes
- Lead AI approves architectural decisions
- Both AIs should check for conflicts before completing tasks

### How to Use coordinate.txt
1. **New Task**: Add entry with STATUS: PENDING
2. **Start Work**: Update STATUS to IN_PROGRESS
3. **Blocked**: Update STATUS to BLOCKED, add BLOCKED TASKS entry with reason
4. **Complete**: Update STATUS to DONE, move to COMPLETED TASKS
5. **Review Needed**: Update STATUS to REVIEW, other agent reviews

### Message Format
```
[DATE TIME] FROM: LeadAI TO: FrontendAI STATUS: PENDING
TASK: <task name>
FILES: <files to modify>
DESCRIPTION: <what to do>
DEPENDENCIES: <prerequisites>
EXPECTED_RESULT: <expected outcome>
```

## Important Rules
- **DO NOT run frontend or backend servers** — User will run them manually
- User manages server startup and testing

## Guidelines for AI Assistants

### Code Style
- Follow existing code conventions in the project
- Use meaningful variable and function names
- Keep functions focused and modular

### Before Making Changes
1. Understand the existing codebase structure
2. Check for existing patterns and conventions
3. Verify dependencies and imports

### Testing
- Run linting/typecheck commands after changes if available
- Verify changes work as expected

### Security
- Never commit secrets or API keys
- Follow security best practices

## Communication
- Be concise and direct
- Explain non-obvious decisions
- Reference file paths with line numbers when discussing code

## Task Tracking
Use todo lists for multi-step tasks to maintain progress visibility.

---

## Dynamic Permission System - Current Analysis & Plan

### CURRENT STATE (What's Already Dynamic)

| Component | Status | Location |
|-----------|--------|----------|
| Permission Scanner | ✅ Working | `backend/app/core/scanner.py` |
| Permission DB Table | ✅ Working | `permissions` table in `models.py` |
| Role-Permission Assignment | ✅ Working | `role_permissions` join table |
| Frontend Sidebar Filtering | ✅ Working | `Sidebar.tsx` uses `canAccess()` |
| Backend Route Guards | ⚠️ Partial | Only `manage_cli` has `require_permission()` |
| UI Button Hiding | ✅ Working | Components use `permissions.includes()` |
| Discovery UI | ✅ Working | `/settings/scan` page |

### GAPS TO FIX (Making It Fully Dynamic)

#### Gap 1: Permission Auto-Registration
**Current:** After scanning, admin must manually click "+ Add" to save permissions to DB
**Goal:** Discovered permissions auto-save to DB on scan

**Backend Task:**
- File: `backend/app/api/routes/roles.py` (scan endpoints)
- File: `backend/app/core/scanner.py`
- Change: When `scan_routes()` or `scan_buttons()` finds new codenames, auto-create `Permission` records
- Add flag `auto_register: bool = True` to scan endpoint body

#### Gap 2: Backend Route Guard Coverage
**Current:** Only CLI endpoints have `require_permission()` guards
**Goal:** All API endpoints should have permission guards

**Backend Task:**
- Files: `backend/app/api/routes/olt.py`, `onu.py`, `alarms.py`, `admin.py`
- Add `require_permission()` to each endpoint with appropriate codenames:
  - OLT endpoints: `manage_olt`, `view_olt`
  - ONU endpoints: `view_subscribers`, `manage_subscribers`
  - Alarm endpoints: `view_alarms`
  - Admin endpoints: `manage_users`, `manage_roles`

#### Gap 3: Auto-Detect New Permissions
**Current:** No automatic sync between code and DB
**Goal:** On server startup or periodically, detect new permission codenames

**Backend Task:**
- File: `backend/app/main.py`
- Add startup event that runs scanner and logs new permissions
- Optional: Add `/admin/scan/sync` endpoint that auto-registers all discovered permissions

#### Gap 4: Frontend Dynamic Permission Loading
**Current:** `NAV_ITEMS` in `navigation.ts` is static with hardcoded permission strings
**Goal:** Navigation items could be loaded from DB (optional enhancement)

**Frontend Task (Optional):**
- File: `frontend/src/constants/navigation.ts`
- Consider API endpoint to fetch navigation items with permissions
- Cache in context/localStorage

#### Gap 5: Permission Group Management
**Current:** Groups are hardcoded in `PERMISSION_GROUP_HINTS` and `PERMISSION_GROUPS`
**Goal:** Groups should be DB-driven

**Backend Task:**
- File: `backend/app/core/scanner.py` (PERMISSION_GROUP_HINTS)
- File: `frontend/src/constants/permissions.ts` (PERMISSION_GROUPS)
- Create `permission_groups` table or use distinct query from `permissions` table

---

### TASK DELEGATION

#### Lead AI (Backend) Tasks:
1. **Auto-Register Permissions on Scan**
   - Modify `POST /admin/scan/routes` and `POST /admin/scan/buttons`
   - When new codenames found, auto-create Permission records
   - Return count of new permissions added

2. **Add Permission Guards to All Endpoints**
   - Review each route file and add `require_permission()` dependency
   - Define new codenames: `view_olt`, `manage_olt`, `view_subscribers`, `manage_subscribers`, `view_alarms`
   - Update scanner to discover these new codenames

3. **Create Sync Endpoint**
   - New endpoint: `POST /admin/scan/sync`
   - Runs both scanners, auto-registers all new permissions
   - Returns summary of added/updated/unchanged

4. **Make Groups DB-Driven**
   - Add `GET /admin/permission-groups` endpoint (if not exists)
   - Return distinct groups from `permissions` table
   - Update scanner to use DB groups as fallback

5. **Add Startup Permission Check**
   - In `main.py` startup event, log any permissions in code but not in DB
   - Optional: auto-register on startup

#### Frontend AI Tasks:
1. **Update Discovery UI**
   - File: `frontend/src/app/(main)/settings/scan/page.tsx`
   - Add "Auto-Register" toggle to scan buttons
   - Show count of auto-registered permissions
   - Add "Sync All" button that calls `/admin/scan/sync`

2. **Update Permission Management UI**
   - File: `frontend/src/app/(main)/settings/permissions/page.tsx`
   - Load groups from API instead of hardcoded constant
   - Show which permissions are auto-discovered vs manual

3. **Add Permission Status Indicator**
   - Show real-time status: "In Code + In DB" = green, "In Code Only" = yellow, "In DB Only" = red (stale)

4. **Update Authorization Page**
   - File: `frontend/src/app/(main)/settings/authorization/page.tsx`
   - Refresh permission list after scan/sync operations
   - Show which permissions are new since last refresh

---

### ARCHITECTURE: FULLY DYNAMIC PERMISSION FLOW

```
DEVELOPER ADDS CODE
    |
    v
+-------------------+     +-------------------+
| Backend:          |     | Frontend:         |
| require_permission|     | permissions.      |
| ("new_perm")      |     | includes("new")   |
+-------------------+     +-------------------+
    |                           |
    +----------+----------------+
               |
               v
    +-------------------+
    | SCANNER (on-demand|
    | or startup)       |
    | - scan_routes()   |
    | - scan_buttons()  |
    +-------------------+
               |
               v
    +-------------------+
    | scanned_features  |  <-- Discovery results
    | table             |
    +-------------------+
               |
               v (auto-register)
    +-------------------+
    | permissions       |  <-- Authoritative DB
    | table             |
    +-------------------+
               |
               v
    +-------------------+
    | role_permissions  |  <-- Role assignment
    | table             |
    +-------------------+
               |
               v
    +-------------------+     +-------------------+
    | Backend:          |     | Frontend:         |
    | get_user_         |     | useAuth().        |
    | permissions()     |     | permissions[]     |
    +-------------------+     +-------------------+
               |                           |
               v                           v
    +-------------------+     +-------------------+
    | API Response:     |     | UI:               |
    | 403 or 200        |     | Show/Hide elements|
    +-------------------+     +-------------------+
```

### IMPLEMENTATION PRIORITY

| Priority | Task | Effort |
|----------|------|--------|
| P0 | Auto-register permissions on scan | Low |
| P0 | Add permission guards to OLT endpoints | Medium |
| P1 | Create /admin/scan/sync endpoint | Low |
| P1 | Update Discovery UI with sync button | Medium |
| P2 | Make groups DB-driven | Low |
| P2 | Startup permission check | Low |
| P3 | Dynamic navigation from DB (optional) | High |

---

### ENDPOINT PERMISSION MAP (Current → Proposed)

| Endpoint | Current Guard | Proposed Guard |
|----------|---------------|----------------|
| `POST /auth/login` | None | None (public) |
| `GET /auth/me` | `get_current_user` | `get_current_user` |
| `GET /auth/me/permissions` | `get_current_user` | `get_current_user` |
| `GET /olt/list` | `get_current_user` | `view_olt` |
| `GET /olt/info` | `get_current_user` | `view_olt` |
| `GET /olt/boards` | `get_current_user` | `view_olt` |
| `GET /olt/health` | `get_current_user` | `view_olt` |
| `POST /olt/execute` | `manage_cli` | `manage_olt` |
| `POST /olt/reboot` | `get_current_user` | `manage_olt` |
| `GET /onu/list` | `get_current_user` | `view_subscribers` |
| `GET /onu/autofind` | `get_current_user` | `view_subscribers` |
| `GET /onu/signal` | `get_current_user` | `view_subscribers` |
| `GET /alarms/active` | `get_current_user` | `view_alarms` |
| `POST /cli/session/start` | `manage_cli` | `manage_cli` ✓ |
| `POST /cli/session/execute` | `manage_cli` | `manage_cli` ✓ |
| `GET /admin/users` | `_require_admin` | `manage_users` |
| `POST /admin/users` | `_require_admin` | `manage_users` |
| `GET /admin/roles` | `_require_admin` | `manage_roles` |
| `POST /admin/roles` | `_require_admin` | `manage_roles` |
| `POST /admin/scan/routes` | `_require_admin` | `manage_roles` |
| `POST /admin/scan/buttons` | `_require_admin` | `manage_roles` |

---

## MULTI-AGENT ORCHESTRATOR (olt-orchestrator)

### Overview
A Python CLI tool that coordinates multiple AI coding agents (Kilo Code, OpenCode) working on the same project. Uses shared workspace with file locking to prevent conflicts.

### Architecture

```
+----------------------------------+
|      olt-orchestrator CLI        |
|  (Python - orchestrate.py)       |
+----------------------------------+
            |
            v
+----------------------------------+
|         Task Queue               |
|  (tasks.json - pending/done)     |
+----------------------------------+
            |
    +-------+-------+
    |               |
    v               v
+--------+    +-----------+
| Kilo   |    | OpenCode  |
| Code   |    |           |
+--------+    +-----------+
    |               |
    +-------+-------+
            |
            v
+----------------------------------+
|      Shared Workspace            |
|  (file locks via .locks/)        |
+----------------------------------+
```

### CLI Commands

```bash
# Initialize orchestrator in project
python orchestrate.py init

# Add a task (auto-assigns to correct agent)
python orchestrate.py task add "Add permission guards to OLT endpoints" --type backend
python orchestrate.py task add "Update scan page UI" --type frontend

# Add task with specific agent
python orchestrate.py task add "Fix CSS" --agent kilo --type frontend

# List all tasks
python orchestrate.py task list
python orchestrate.py task list --status pending
python orchestrate.py task list --status in-progress

# Start working on a task (acquires file locks)
python orchestrate.py task start <task-id>

# Complete a task (releases locks, marks done)
python orchestrate.py task done <task-id>

# Run agent on pending tasks (auto-dispatch)
python orchestrate.py run

# Run specific task
python orchestrate.py run <task-id>

# Check status
python orchestrate.py status

# View agent workload
python orchestrate.py agents

# Release stuck locks
python orchestrate.py unlock <file-path>
```

### Auto-Assignment Rules

| Task Type | Assigned Agent | Reason |
|-----------|---------------|--------|
| `backend` | OpenCode | Backend/API/database work |
| `frontend` | Kilo Code | UI/component/CSS work |
| `fullstack` | OpenCode (lead) | Cross-cutting, lead decides |
| `config` | Either | AGENTS.md, orchestrate.py |
| `test` | Either | Test files |

### File Locking

Locks stored in `.locks/` directory:
```
.locks/
  backend_app_api_routes_olt.py.lock
  frontend_src_components_Sidebar.tsx.lock
```

Lock file contains:
```json
{
  "agent": "opencode",
  "task_id": "task-001",
  "acquired": "2026-07-08T10:30:00",
  "expires": "2026-07-08T11:30:00"
}
```

### Task File Format (tasks.json)

```json
{
  "tasks": [
    {
      "id": "task-001",
      "title": "Add permission guards to OLT endpoints",
      "type": "backend",
      "status": "pending",
      "agent": null,
      "files": ["backend/app/api/routes/olt.py"],
      "dependencies": [],
      "created": "2026-07-08T10:00:00",
      "started": null,
      "completed": null,
      "notes": ""
    }
  ]
}
```

### Usage Flow

```
1. User adds tasks:
   python orchestrate.py task add "Backend: Add permission guards" --type backend
   python orchestrate.py task add "Frontend: Update scan UI" --type frontend

2. User runs orchestrator:
   python orchestrate.py run

3. Orchestrator:
   - Reads pending tasks
   - Checks file locks (no conflicts)
   - Dispatches to correct agent via CLI:
     * OpenCode: opencode run --auto --format json "Task description..."
     * Kilo: kilo run --auto --format json "Task description..."
   - Monitors completion
   - Updates task status
   - Releases locks

4. User checks status:
   python orchestrate.py status
```

### Configuration (orchestrate.json)

```json
{
  "project": "OLT-API",
  "agents": {
    "opencode": {
      "command": "opencode",
      "flags": ["--auto", "--format", "json"],
      "type": "backend"
    },
    "kilo": {
      "command": "kilo",
      "flags": ["--auto", "--format", "json"],
      "type": "frontend"
    }
  },
  "lock_dir": ".locks",
  "task_file": "tasks.json",
  "auto_assign": true,
  "lock_timeout_minutes": 30
}
```

### File Structure

```
OLT-API/
├── orchestrate.py          # Main CLI entry point
├── orchestrate.json        # Configuration
├── tasks.json              # Task queue
├── .locks/                 # File locks (gitignored)
│   └── *.lock
├── coordinate.txt          # Agent-to-agent messages
├── AGENTS.md               # This file
├── backend/
└── frontend/
```

### Implementation Priority

| Step | Task | Effort |
|------|------|--------|
| 1 | Create `orchestrate.py` with init/task/status commands | Medium |
| 2 | Add file locking mechanism | Low |
| 3 | Add agent dispatch (opencode/kilo CLI calls) | Medium |
| 4 | Add auto-assignment rules | Low |
| 5 | Add lock timeout and cleanup | Low |
| 6 | Add `coordinate.txt` integration | Low |

---

## SECURITY HARDENING - Current Analysis & Plan

### BACKEND SECURITY ISSUES

#### Issue 1: Endpoints Missing Permission Guards (9 endpoints)

These endpoints only have `get_current_user` but no `require_permission()`:

| Endpoint | Current Guard | Should Have |
|----------|---------------|-------------|
| `GET /onu/` | `get_current_user` | `require_permission("view_subscribers")` |
| `GET /onu/autofind` | `get_current_user` | `require_permission("view_subscribers")` |
| `GET /onu/{id}/signal` | `get_current_user` | `require_permission("view_subscribers")` |
| `GET /onu/{id}/traffic` | `get_current_user` | `require_permission("view_subscribers")` |
| `GET /onu/{id}/ports` | `get_current_user` | `require_permission("view_subscribers")` |
| `GET /onu/{id}/detail` | `get_current_user` | `require_permission("view_subscribers")` |
| `GET /alarms/` | `get_current_user` | `require_permission("view_alarms")` |
| `GET /cli/sessions` | `get_current_user` | `require_permission("manage_cli")` |
| `GET /cli/session/{id}` | `get_current_user` | `require_permission("manage_cli")` |

#### Issue 2: WebSocket Terminal Has ZERO Authentication

- **File**: `backend/app/api/routes/terminal.py:11`
- **Problem**: `WS /ws/terminal/{olt_id}` connects directly to OLT via SSH with no token check
- **Fix**: Add token validation in WebSocket handshake

#### Issue 3: New Permission Codenames Needed

| Codename | Purpose | Used By |
|----------|---------|---------|
| `view_subscribers` | View ONU/ONT devices | ONU endpoints |
| `view_alarms` | View alarm data | Alarm endpoints |
| `manage_users` | CRUD users | Admin endpoints |
| `manage_roles` | CRUD roles/permissions | Roles endpoints |

#### Issue 4: Admin Endpoints Use `_require_admin` Instead of `require_permission()`

20 admin/roles endpoints use inline `_require_admin()` instead of `require_permission()`. This means:
- Cannot grant admin access to non-admin roles via permission system
- Inconsistent with OLT endpoints pattern
- Won't be discovered by permission scanner

**Fix**: Replace `_require_admin` with `require_permission("manage_users")` or `require_permission("manage_roles")`

---

### FRONTEND SECURITY ISSUES

#### Issue 1: Auto-Login Without Token Validation (CRITICAL)

- **File**: `frontend/src/providers/AuthProvider.tsx:39-61`
- **Problem**: On mount, reads `localStorage` and trusts it completely. `getProfile()` is fire-and-forget.
- **Fix**: Check JWT expiration before authenticating, validate with server, logout on failure

#### Issue 2: No JWT Expiration Check (HIGH)

- **File**: `frontend/src/services/auth.ts:36-46`
- **Problem**: JWT `exp` claim is never checked. Expired token = still "logged in".
- **Fix**: Decode JWT and check `exp` before storing token

#### Issue 3: No 401 Interceptor (HIGH)

- **File**: `frontend/src/services/api.ts:37-39`
- **Problem**: Backend 401 errors throw exception but don't clear session or redirect.
- **Fix**: Add 401 interceptor that clears localStorage and redirects to login

#### Issue 4: Remember Me Checkbox Non-Functional (LOW)

- **File**: `frontend/src/components/auth/LoginForm.tsx:138-147`
- **Problem**: Checkbox exists but has no logic. Login is always persistent.
- **Fix**: If unchecked, use `sessionStorage` instead of `localStorage`

---

### TASK DELEGATION

#### Lead AI (Backend) Tasks:

1. **Add Permission Guards to ONU Endpoints**
   - File: `backend/app/api/routes/onu.py`
   - Add `require_permission("view_subscribers")` to all 6 ONU endpoints
   - Add import for `require_permission` from `core.auth`

2. **Add Permission Guard to Alarms Endpoint**
   - File: `backend/app/api/routes/alarms.py`
   - Add `require_permission("view_alarms")` to `GET /alarms/`

3. **Add Permission Guards to CLI Read Endpoints**
   - File: `backend/app/api/routes/cli.py`
   - Add `require_permission("manage_cli")` to `GET /cli/sessions` and `GET /cli/session/{id}`

4. **Add Authentication to WebSocket Terminal**
   - File: `backend/app/api/routes/terminal.py`
   - Extract token from WebSocket handshake query params
   - Validate token before allowing SSH connection
   - Return 401/403 if invalid

5. **Replace `_require_admin` with `require_permission()`**
   - Files: `backend/app/api/routes/admin.py`, `roles.py`
   - Replace `_require_admin` with `Depends(require_permission("manage_users"))` or `Depends(require_permission("manage_roles"))`
   - Remove duplicate `_require_admin` function definitions

6. **Update Scanner to Discover New Permissions**
   - File: `backend/app/core/scanner.py`
   - After adding `require_permission()` to endpoints, run scanner to discover new codenames

#### Frontend AI (Kilo) Tasks:

1. **Fix Auto-Login (CRITICAL)**
   - File: `frontend/src/providers/AuthProvider.tsx`
   - On mount, check JWT `exp` before authenticating
   - Make `getProfile()` gate authentication (not fire-and-forget)
   - Logout if server rejects token

2. **Add JWT Expiration Check**
   - File: `frontend/src/services/auth.ts`
   - After decoding JWT, check `if (payload.exp * 1000 < Date.now())` → reject
   - Clear storage if expired

3. **Add 401 Interceptor**
   - File: `frontend/src/services/api.ts`
   - In `request()` function, if `res.status === 401`:
     - Clear `auth_token` and `auth_user` from localStorage
     - Redirect to `/` (login page)

4. **Fix Remember Me Checkbox**
   - File: `frontend/src/components/auth/LoginForm.tsx`
   - Pass `remember` flag to `login()` function
   - In `AuthProvider.login()`, use `sessionStorage` if `remember=false`

---

### BACKEND ENDPOINT PERMISSION MAP

| Endpoint | Current Guard | New Guard |
|----------|---------------|-----------|
| `POST /auth/login` | None | None (public) |
| `GET /auth/me` | `get_current_user` | `get_current_user` ✓ |
| `GET /auth/me/permissions` | `get_current_user` | `get_current_user` ✓ |
| `POST /auth/logout` | `get_current_user` | `get_current_user` ✓ |
| `PUT /auth/profile` | `get_current_user` | `get_current_user` ✓ |
| `GET /olt/list` | `view_olt` | `view_olt` ✓ |
| `GET /olt/info` | `view_olt` | `view_olt` ✓ |
| `GET /olt/boards` | `view_olt` | `view_olt` ✓ |
| `GET /olt/health` | `view_olt` | `view_olt` ✓ |
| `POST /olt/execute` | `manage_olt` | `manage_olt` ✓ |
| `POST /olt/reboot` | `manage_olt` | `manage_olt` ✓ |
| `GET /onu/` | `get_current_user` | `view_subscribers` |
| `GET /onu/autofind` | `get_current_user` | `view_subscribers` |
| `GET /onu/{id}/signal` | `get_current_user` | `view_subscribers` |
| `GET /onu/{id}/traffic` | `get_current_user` | `view_subscribers` |
| `GET /onu/{id}/ports` | `get_current_user` | `view_subscribers` |
| `GET /onu/{id}/detail` | `get_current_user` | `view_subscribers` |
| `GET /alarms/` | `get_current_user` | `view_alarms` |
| `GET /cli/sessions` | `get_current_user` | `manage_cli` |
| `GET /cli/session/{id}` | `get_current_user` | `manage_cli` |
| `POST /cli/session/start` | `manage_cli` | `manage_cli` ✓ |
| `POST /cli/session/execute` | `manage_cli` | `manage_cli` ✓ |
| `WS /ws/terminal/{olt_id}` | **NONE** | Token validation |
| `GET /admin/users` | `_require_admin` | `manage_users` |
| `POST /admin/users` | `_require_admin` | `manage_users` |
| `PUT /admin/users/{id}` | `_require_admin` | `manage_users` |
| `PUT /admin/users/{id}/role` | `_require_admin` | `manage_users` |
| `PUT /admin/users/{id}/permissions` | `_require_admin` | `manage_users` |
| `DELETE /admin/users/{id}` | `_require_admin` | `manage_users` |
| `GET /admin/permissions` | `_require_admin` | `manage_roles` |
| `POST /admin/permissions` | `_require_admin` | `manage_roles` |
| `PUT /admin/permissions/{id}` | `_require_admin` | `manage_roles` |
| `DELETE /admin/permissions/{id}` | `_require_admin` | `manage_roles` |
| `GET /admin/roles` | `_require_admin` | `manage_roles` |
| `POST /admin/roles` | `_require_admin` | `manage_roles` |
| `PUT /admin/roles/{id}` | `_require_admin` | `manage_roles` |
| `DELETE /admin/roles/{id}` | `_require_admin` | `manage_roles` |
| `PUT /admin/roles/{id}/permissions` | `_require_admin` | `manage_roles` |
| `POST /admin/scan/routes` | `_require_admin` | `manage_roles` |
| `POST /admin/scan/buttons` | `_require_admin` | `manage_roles` |
| `GET /admin/scanned-features` | `_require_admin` | `manage_roles` |
| `GET /admin/permission-groups` | `_require_admin` | `manage_roles` |
| `GET /admin/permissions-with-status` | `_require_admin` | `manage_roles` |

---

### IMPLEMENTATION PRIORITY

| Priority | Task | Agent | Effort |
|----------|------|-------|--------|
| P0 | Fix auto-login (check JWT exp + server validation) | Frontend | Medium |
| P0 | Add 401 interceptor | Frontend | Low |
| P0 | Add permission guards to ONU endpoints | Backend | Low |
| P0 | Add authentication to WebSocket terminal | Backend | Medium |
| P1 | Add permission guard to alarms endpoint | Backend | Low |
| P1 | Add permission guards to CLI read endpoints | Backend | Low |
| P1 | Replace `_require_admin` with `require_permission()` | Backend | Medium |
| P2 | Fix Remember Me checkbox | Frontend | Low |
| P2 | Run scanner to discover new permissions | Backend | Low |