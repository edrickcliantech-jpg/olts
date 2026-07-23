# Smart ISP OLT API — Project Guide

Last updated: June 20, 2026

## Quick Start

```powershell
$env:PYTHONPATH = "."
python app/main.py
```

API: `http://localhost:8001` | Swagger: `/docs` | Tests: `python -m pytest` (26 passing)

## OLT Hardware

| Slot | Board | Status | Type |
|------|-------|--------|------|
| 0 | H805GPFD | Normal | GPON (16 ports) |
| 1 | H805GPFD | Normal | GPON (16 ports) |
| 6 | H802SCUN | Active_normal | Control/Switching |
| 8 | H801X2CS | Normal | 10GE Uplink |

- **Model:** Huawei MA5683T | **Firmware:** MA5600V800R018C00 | **Patch:** SPH209
- **IP:** 192.168.80.88 | **SSH:** root / Admin@1234

## API Endpoints

### Authentication
| Method | Path | Description |
|--------|------|-------------|
| POST | `/auth/login` | Login → JWT token (default: admin/admin123) |

**Safety:** When `AUTH_ENABLED=false` (default in `.env`), all endpoints work without auth. Set `AUTH_ENABLED=true` to enforce Bearer JWT on all endpoints.

### OLT
| Method | Path | Description |
|--------|------|-------------|
| GET | `/olt/info` | Version, patch, product, uptime |
| GET | `/olt/boards` | Board inventory |
| GET | `/olt/health` | CPU, memory, temperature |
| POST | `/olt/execute?command=<cmd>` | Raw read-only CLI (blacklist-protected) |
| POST | `/olt/reboot?confirm=true` | Reboot OLT |

### ONU
| Method | Path | Description |
|--------|------|-------------|
| GET | `/onu/?frame=0&slot=0&port=0` | All ONUs on a port (includes offline) |
| GET | `/onu/autofind` | Unregistered ONUs |
| GET | `/onu/{id}/signal?frame=0&slot=0&port=0` | Optical signal |
| GET | `/onu/{id}/traffic?frame=0&slot=0&port=0` | Traffic stats |
| GET | `/onu/{id}/ports?frame=0&slot=0&port=0` | Port status (returns empty on this firmware) |
| GET | `/onu/{id}/detail?frame=0&slot=0&port=0` | Serial, version, run state |

### Alarms
| Method | Path | Description |
|--------|------|-------------|
| GET | `/alarms/` | Active alarms |

## Verified Working Commands (Live OLT Test)

All tested directly on MA5600V800R018C00 via SSH:

| Category | Command | Notes |
|----------|---------|-------|
| System | `display board 0` | Board inventory |
| System | `display cpu 0/6` | CPU usage of slot 6 |
| System | `display mem 0/6` | Memory usage |
| System | `display temperature 0/6` | Temperature |
| System | `display version` + Enter | Returns MA5600V800R018C00, SPH209, MA5683T |
| Config | `display current-configuration` + Enter | Full running config |
| Config | `display current-configuration simple` + Enter | Simplified config |
| Config | `display current-configuration port 0/0/0` | GPON port 0/0/0 config |
| Config | `display current-configuration ont 0/0/0 1` | ONU 1 config on port 0/0/0 |
| Config | `display current-configuration service-port 0` | Service port index 0 |
| ONU | `display ont info 0 0 0 all` | All ONUs on port 0/0/0 (includes offline) |
| ONU | `display ont info 0 0 0 1` | Specific ONU detail |
| ONU | `display ont statistics performance 0/0 0 1 current-15minutes` | Traffic stats |
| ONU | `display ont autofind all` | Unregistered ONUs |
| Profiles | `display ont-lineprofile gpon all` | 5 GPON line profiles |
| Profiles | `display ont-lineprofile gpon profile-id 1` | Profile 1 details |
| Profiles | `display dba-profile all` + Enter | 1 DBA profile (ID 0, 8M/20M) |
| Profiles | `display service-port all` + Enter | No service ports configured |
| VLAN | `display vlan all` + Enter | 3 VLANs: 1, 200, 800 |
| VLAN | `display vlan 200` + Enter | VLAN 200 details + port members |
| VLAN | `display vlan number` | VLAN count summary |
| VLAN | `display interface vlanif 800` | IP 10.80.0.2/20, DOWN |
| VLAN | `display interface vlanif 1` | No IP, DOWN |
| Subscribers | `display esl online-info all` | Online VoIP subscribers (0 total) |
| Alarms | `display alarm active all` + Enter | Active alarms |

## Commands That Do NOT Work (on this firmware)

| Command | Why | Alternative |
|---------|-----|-------------|
| `display ont optical-info` | Not supported | None found |
| `display ont traffic` | Not supported | Use `display ont statistics performance ... current-15minutes` |
| `display ont port attribute` | Only supports CATV, not GPON | `/onu/{id}/ports` returns empty |
| `display ont port info` | Not supported | None |
| `display ont state` | Not supported | Use `display ont info` for run state |
| `display ont online-fail` | Not supported | None |
| `display ont customized-info` | Not supported | None |
| `display ont load` | Not supported | None |
| `display ont pots` | Not supported | None |
| `display manager` | Not supported | None |
| `display aaa` | Not supported | None |
| `display local-user` | Not supported | None |
| `display ssh` | Not supported | None |

## Firmware-Specific Behavior

- **`display version`**: Returns empty through paramiko `exec_command`, but works via `invoke_shell()` (interactive). The API uses `invoke_shell()` so it works.
- **Space stripping**: OLT echo-back strips spaces between F/S/P and ONU ID tokens (e.g., `0/0 0 1` shown as `0/001`). Commands still process correctly despite display artifact.
- **`?` character**: Triggers interactive help mode — NEVER send through API.

## Line Profiles Found

| ID | Name |
|----|------|
| 0 | line-profile_default_0 |
| 1 | SMARTOLT_FLEXIBLE_GPON |
| 2 | SMARTOLT_FLEXIBLE_XGPON |
| 3 | SMARTOLT_FLEXIBLE_XGSPON |
| 20 | PPPoE_200 |

## VLAN Configuration

| VLAN | Type | Attribute | VLAN IF | IP |
|------|------|-----------|---------|-----|
| 1 | smart | common | vlanif1 (DOWN) | None |
| 200 | smart | common | None (L2 only) | — |
| 800 | smart | common | vlanif800 (DOWN) | 10.80.0.2/20 |

All VLANs on uplink ports 0/8/0 and 0/8/1 (H801X2CS 10GE).

## User Management (Needs Live Verification)

These commands were found via help but NOT executed on the OLT:

| Command | Purpose | Status |
|---------|---------|--------|
| `terminal user name` | Interactive password change | Help confirmed |
| `ssh user root authentication-type password` | Set SSH auth type | Seen in running config |
| `terminal user-profile modify passwordperiod` | Password change period | Help confirmed |
| `terminal user-profile modify usernameperiod` | Username change period | Help confirmed |
| `terminal user add/delete/modify` | User management | Help confirmed |
| `terminal user-profile add/delete/modify` | User profile management | Help confirmed |

**Current SSH users:** `root` (admin), `smartoltusr` (SmartOLT) — both password auth.

## SSH Session Behavior

- Single persistent session via paramiko `invoke_shell()`
- Enters `enable` → `config` mode on connect
- Auto-answers `---- More ----` (space) and `{ <cr>|... }: ` (Enter)
- Reconnects on disconnect (e.g., after reboot)
- Prompt regex: `MA5683T(config)#`
- Concurrent session limit: ~2-3 (exceeding returns "Reenter times have reached the upper limit")
- Background messages ("The percentage of saved data on 6 slot's control board is: X%") can corrupt session

## Known Issues

1. **Port 8001 ghost process** on Windows (TIME_WAIT). Use port 8003 for temp testing.
2. **`/olt/info`** returns null `display version` fields (`display version` works interactively but returned empty during testing)
3. **`/onu/{id}/signal`** uses `display ont optical-info` which is NOT supported on this firmware
4. **`/onu/{id}/ports`** returns empty — `display ont port attribute` only supports CATV
5. **Blacklist approach** — safer to switch to allowlist of `display` commands

## Key Source Files

| File | Role |
|------|------|
| `app/main.py` | FastAPI app entry point |
| `app/core/ssh_manager.py` | SSH singleton, prompt handling, reconnection |
| `app/services/olt_service.py` | Business logic, blacklist validation |
| `app/drivers/huawei/driver.py` | Command-to-CLI mapping |
| `app/drivers/huawei/parsers.py` | CLI output regex parsers |
| `app/drivers/base.py` | AbstractOLTDriver interface |
| `app/api/routes/olt.py` | OLT route handlers |
| `app/api/routes/onu.py` | ONU route handlers |
| `app/api/routes/alarms.py` | Alarm route handler |
| `tests/test_api.py` | API integration tests (13) |
| `tests/test_parsers.py` | Parser unit tests (10) |

## Documentation Index

| File | What it is |
|------|------------|
| `START_HERE.md` | This file — comprehensive project guide |
| `README.md` | Short overview |
| `LIVE_ENDPOINT_CHECK_AND_REBOOT_UPDATE.md` | Raw SSH test results and SSH internals |
| `MA5683T_INVESTIGATION_REPORT.md` | Hardware and command reference |
| `SMART_ISP_Backend_Development_Specification.txt` | Original spec |
| `FUTURE_AUTH_AND_DB_PLAN.txt` | Auth + DB roadmap |
| `SESSION_LOG_2026-06-20.txt` | Detailed session log |
