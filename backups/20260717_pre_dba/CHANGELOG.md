# Changelog

## July 17, 2026 — Session 2: Unique Constraint + Form Lock + Telnet Fix

### Unique Constraint on OLT IP

**1. One OLT per IP address**
- Files: `models.py`, `olt.py`, `main.py`
- Changed from `UNIQUE(host, connection_type)` to `UNIQUE(host)`
- Cannot add same IP twice (regardless of connection type)
- Error message: `"An OLT with IP 192.168.1.1 already exists"`
- Migration drops old `uq_olt_host_connection_type` index, creates `uq_olt_host`
- Backup: `backups/20260717_unique_constraint/`

### Form Lock During Test

**2. All form fields locked while test is running**
- File: `OltList.tsx`
- Added `onStart` callback to `CommandTestInline`
- `testingCommand` state tracks test in-progress
- All fields (Name, Location, IP, Port, Connection, Commands) `disabled={testingCommand}`
- Prevents switching connection type mid-test
- Prevents stale `onResult` from enabling save with wrong results

**3. AbortController prevents stale callbacks**
- File: `CommandTestInline.tsx`
- `useEffect` cleanup sets `cancelled = true` and calls `abortController.abort()`
- When component unmounts (switching connection type/command), in-flight test is cancelled
- `onResult` never fires on unmounted parent

### Telnet Test Fix

**4. Telnet test label shows port**
- File: `CommandTestInline.tsx`
- Changed from `telnet {host}` (port hidden if 23) to `telnet {host} {port}` (always)
- Example: `telnet 192.168.1.1 23`

**5. Removed hardcoded Telnet commands**
- File: `telnet_manager.py`
- Removed `scroll 512` and `enable` commands from `_connect()`
- Telnet now only does: connect → login → execute commands from sequence
- Commands come from the command config, not hardcoded

**6. Removed duplicate Telnet function**
- File: `olt.py`
- Removed duplicate `_test_telnet_connection_with_sequence` that used raw socket
- Now uses single implementation via `telnet_manager.execute_sequence()`

### Files Modified

| File | Changes |
|------|---------|
| `backend/app/db/models.py` | `UniqueConstraint("host", name="uq_olt_host")` |
| `backend/app/main.py` | Migration: drop old index, create new unique index on host |
| `backend/app/api/routes/olt.py` | Create/update check host only, removed duplicate telnet function |
| `backend/app/core/telnet_manager.py` | Removed hardcoded `scroll 512` / `enable` from `_connect()` |
| `frontend/src/components/olt/OltList.tsx` | All fields disabled during test, `IpInput` accepts `disabled` prop |
| `frontend/src/components/olt/commandTestInline.tsx` | `onStart` callback, `AbortController` cleanup, telnet label with port |

### Backup Location
- `backups/20260717_unique_constraint/` — models.py, olt.py, main.py (before host-only constraint)

## July 17, 2026 — Session 1: Connection Fixes + ICMP Ping + Form Validation

### Critical Fixes

**1. `_get_command_credentials()` — AttributeError fix**
- Files: `olt.py`, `cli.py`, `terminal.py`
- Problem: Accessed `cmd.ssh_username` / `cmd.ssh_password` which don't exist on `OLTCommand` model
- Fix: Parses `command_sequence` JSON to extract credentials from steps 0 (username) and 1 (password)
- Pattern: `json.loads(cmd.command_sequence)` → `steps[0]["cmd"]` = username, `steps[1]["cmd"]` = password

**2. SSH/Telnet Connection Leak — OLT session lock**
- Files: `ssh_manager.py`, `command_executor.py`, `olt.py`, `admin.py`, `telnet_manager.py`
- Problem: `SSHManager._connections` dict pooled connections forever, never released after command execution
- Fix: Added `SSHManager.release(host, port, user)` method; all execution endpoints use `try/finally` to close connections
- Affected endpoints: `POST /olt/test-command`, `POST /olt/{id}/test`, `POST /admin/commands/{id}/test`
- `TelnetManager.execute_sequence()` and `execute_command()` now close connections in `finally` block
- `CommandExecutor._execute_ssh()` calls `self.disconnect()` in `finally` block

**3. ICMP Ping replaces SSH/Telnet ping**
- New file: `backend/app/core/ping.py`
- Problem: `GET /olt/ping` opened SSH/Telnet connections just to check status, consuming OLT session slots
- Fix: Uses system `ping` command (`ping -n 1 -w 1000 <host>` on Windows)
- `GET /olt/ping` — single OLT ICMP check
- `GET /olt/ping-all` — concurrent ICMP pings via `asyncio.gather`

### Backend Changes

**4. `test-command` endpoint — connection_type filter**
- File: `olt.py`
- Added `OLTCommand.connection_type == connection_type` to query filter
- Prevents using telnet command when SSH is selected (and vice versa)

**5. Telnet connection cleanup**
- File: `telnet_manager.py`
- `execute_sequence()`: Added `finally: conn.close()`
- `execute_command()`: Added `finally: conn.close()`
- Files: `olt.py` — `_test_telnet_connection()` and `_test_telnet_connection_with_command()` now close connections

### Frontend Changes

**6. OLT form — required fields + validation**
- File: `OltList.tsx`
- Name, Location, IP Address now marked as required (`*`)
- IP validation: checks for 4 complete octets (not partial like "192.168")
- Command selection required
- `isFormValid` = complete IP + name + location + command selected + test succeeded
- Save button disabled until all conditions met
- Test section only renders when all fields filled

**7. Command test — auto-run with guards**
- File: `CommandTestInline.tsx`
- Auto-runs when component mounts (triggered by all fields being filled)
- Does NOT auto-run when form is incomplete
- Removed auto-select of first command in `openCreate()`

**8. Command dropdown — connection type segregation**
- File: `OltList.tsx`
- Dropdown filters commands by `connection_type` matching OLT's selected type
- Changing connection type clears selected command and test result

### Files Modified

| File | Changes |
|------|---------|
| `backend/app/core/ping.py` | New — ICMP ping utility |
| `backend/app/core/ssh_manager.py` | Added `release()` method |
| `backend/app/core/telnet_manager.py` | Added `finally: conn.close()` to execute methods |
| `backend/app/services/command_executor.py` | Added `disconnect()` method + `finally` blocks |
| `backend/app/api/routes/olt.py` | ICMP ping + connection cleanup + connection_type filter |
| `backend/app/api/routes/cli.py` | Fixed `_get_command_credentials()` JSON parsing |
| `backend/app/api/routes/terminal.py` | Fixed `_get_command_credentials()` JSON parsing |
| `backend/app/api/routes/admin.py` | Added `executor.disconnect()` in test endpoint |
| `frontend/src/components/olt/OltList.tsx` | Required fields + validation + isFormValid |
| `frontend/src/components/olt/CommandTestInline.tsx` | Auto-run with proper guards |

### Backup Location
- `backups/20260717_020707/` — All 10 modified files

## June 20, 2026 (Session 4) — Auth + Database Phase 1

New:

- `app/database.py` — SQLAlchemy SQLite engine, session, get_db dependency.
- `app/db/models.py` — `User` and `OLT` SQLAlchemy models.
- `app/core/auth.py` — JWT creation/validation, bcrypt password hashing, `get_current_user` dependency with AUTH_ENABLED toggle.
- `app/api/models/auth.py` — `LoginRequest` and `TokenResponse` Pydantic schemas.
- `app/api/routes/auth.py` — `POST /auth/login` endpoint.
- `tests/conftest.py` — In-memory DB init with seeded admin/test OLT.
- `tests/test_api.py` — 3 auth tests (login success, wrong password, nonexistent user).

Modified:

- `app/main.py` — Auth router, startup DB init + seed, OpenAPI security scheme (BearerAuth).
- `app/api/routes/olt.py` — Added `current_user` dependency to all endpoints.
- `app/api/routes/onu.py` — Same.
- `app/api/routes/alarms.py` — Same.
- `app/core/config.py` — Added `AUTH_ENABLED` (bool, default False) and `SECRET_KEY` fields.
- `.env` / `.env.example` — Added `AUTH_ENABLED=false` and `SECRET_KEY=...`.
- `requirements.txt` — Added `sqlalchemy`, `python-jose[cryptography]`, `bcrypt`.
- `.gitignore` — Added `*.db` pattern.

Safety:

- `AUTH_ENABLED=false` (default) — all endpoints work without authentication, identical to before.
- `AUTH_ENABLED=true` — all endpoints (except `/auth/login` and `/`) require valid Bearer JWT.
- Default seed: admin / admin123 (dev credentials).

Tests: 26 passing (23 existing + 3 auth).

## June 20, 2026 (Session 3)

Documentation cleanup:

- Rewrote `to_read/START_HERE.md` — accurate verified/non-working/needs-verification tables, line profile inventory, VLAN config, known issues, source file index.
- Fixed `to_read/LIVE_ENDPOINT_CHECK_AND_REBOOT_UPDATE.md` — moved `display ont port attribute` from "Working" to "Not Working", revised ONU ports section.
- Updated `to_read/README.md` — simplified firmware notes.
- Updated `to_read/SESSION_LOG_2026-06-20.txt` — appended session 3 notes.
- Updated `to_read/CHANGELOG.md`.

## June 20, 2026

Documentation:

- Moved documentation-only files into `to_read/`.
- Added `to_read/START_HERE.md` as the main future reference.
- Updated `to_read/README.md` with current API, test, and reboot information.
- Added and updated `to_read/LIVE_ENDPOINT_CHECK_AND_REBOOT_UPDATE.md`.

API:

- Added `POST /olt/reboot?confirm=true`.
- Added `POST /olt/restart?confirm=true` as an alias for reboot.
- Kept `POST /olt/execute?command=reboot` blocked for safety.

Reboot behavior:

- First live reboot test with plain `reboot` did not reboot because Huawei returned an options prompt.
- Reboot command was changed to `reboot system`.
- Live verification showed `reboot system` was accepted, Huawei confirmation was answered with `y`, OLT-backed API calls temporarily failed, then `/olt/boards` recovered.

Fixes:

- CPU parser now returns `m1` and `m5`, matching the API response model.
- Tests were updated for the current behavior.

Verification:

- Swagger `/docs` loads and includes `/olt/reboot` and `/olt/restart`.
- Pytest result: `18 passed`.

Known follow-ups:

- `/olt/info` returns null fields because `display version` returned empty output through the current SSH flow.
- `/onu/{onu_id}/signal` still needs the correct optical signal command for this exact firmware.
- `/olt/execute` should eventually use an allowlist instead of only a blacklist.

