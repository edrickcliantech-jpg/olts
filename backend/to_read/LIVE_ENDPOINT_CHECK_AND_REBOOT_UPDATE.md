# Live Endpoint Check and Reboot API Update

Date: June 20, 2026

## Live-Verified OLT Commands

Through direct SSH interaction with `192.168.80.88`:

### Working

| Command | Output |
|---------|--------|
| `display board 0` | 4 boards found (slots 0,1,6,8) |
| `display cpu 0/6` | CPU usage |
| `display mem 0/6` | Memory usage |
| `display temperature 0/6` | Temperature |
| `display current-configuration` | Full running config |
| `display current-configuration simple` | Simplified config |
| `display current-configuration port 0/0/0` | Port config for F/S/P |
| `display current-configuration ont 0/0/0 1` | ONU config for F/S/P + ontid |
| `display ont info 0 0 0 all` | "There is no ONT available" |
| `display ont statistics performance 0/0 0 1 current-15minutes` | "The ONT does not exist" |
| `display ont autofind all` | Empty (no pending ONTs) |
| `display esl online-info all` | "Total: 0" |
| `terminal user name` | [not tested] Interactive password change |
| `ssh user root authentication-type password` | [not tested] Set SSH password auth |
| `terminal user-profile modify passwordperiod` | [not tested] Password change period |
| `display ont-lineprofile gpon all` | 5 profiles: default, SMARTOLT_FLEXIBLE_GPON/XGPON/XGSPON, PPPoE_200 |
| `display ont-lineprofile gpon profile-id 1` | Profile 1 (SMARTOLT_FLEXIBLE_GPON) details |
| `display dba-profile all` | 1 DBA profile: ID 0, type 3, assure 8192/max 20480 kbps |
| `display service-port all` | "No service virtual port can be operated" |
| `display vlan all` | 3 VLANs: 1, 200, 800 (all smart/common) |
| `display vlan 200` | VLAN 200 details + F/S/P port members |
| `display vlan number` | "The total of VLAN(s) in system: 3" |
| `display interface vlanif 800` | IP 10.80.0.2/20, MAC 04f9-38bd-4133 |
| `display interface vlanif 1` | No IP, DOWN |
| `display alarm active` | Sub-prompt: `{ <cr>|detail|list }: ` |

### Not Working

| Command | Issue |
|---------|-------|
| `display version` | Returns empty through paramiko `exec_command` (works via `invoke_shell`) |
| `display ont optical-info` (all variants) | Not supported on MA5600V800R018C00 |
| `display ont traffic` | Not supported |
| `display ont port attribute 0/0 0 1` | Returns "Unknown command" — only accepts `catv` subcommand, not GPON |
| `display ont state` | Not supported |
| `display ont online-fail` | Not supported |

## SSH Manager Improvements

Two major enhancements were made to `ssh_manager.py`:

### 1. `---- More ----` Pagination Handling

The `_read_until_prompt` method now detects `---- More ----` in output, sends a space character to continue, and accumulates output across multiple pages. Handles split chunks where `More` is partially received.

### 2. `{ <cr>|... }: ` Interactive Prompt Handling

Detects prompts like:
- `{ <cr>|configuration<K>|data<K> }:`
- `{ <cr>|detail<K>|list<K> }:`
- `{ all<K>|mgid<K>|startuser<K> }:`

When `<cr>` is an option, sends Enter. Strips the prompt line from final output.

## Blacklist Fix

Changed from substring matching to whole-word regex matching:

```python
# Before (substring - blocked "display current-configuration"):
DANGEROUS_KEYWORDS = ["reboot", "save", "config", ...]

# After (whole-word - only blocks exact matches):
pattern = r'\b(?:' + '|'.join(re.escape(kw) for kw in DANGEROUS_KEYWORDS) + r')\b'
```

`display current-configuration` now works through `/olt/execute`.

## New ONU Endpoints

### GET /onu/{id}/traffic
- Command: `display ont statistics performance 0/0 {port} {onu_id} current-15minutes`
- Parses: inbound/outbound packets, bytes, unicast, multicast, broadcast

### GET /onu/{id}/ports
- Command: `display ont port attribute {fsp} {port} {onu_id}` (only CATV, NOT GPON)
- Parser handles "Unknown command" gracefully — returns empty list
- Note: No working GPON port status command exists on this firmware

### GET /onu/{id}/detail
- Command: `display ont info {frame} {slot} {port} {onu_id}`
- Parses: SN, description, software version, hardware version, run state

### Removed
- `POST /olt/restart` - Removed (only `/olt/reboot?confirm=true` exists).

## API Test Summary

- `tests/test_api.py`: 13 tests (status routes + 4x ONU routes + execute + reboot)
- `tests/test_parsers.py`: 10 tests (system info, boards, health, alarms, ONU parse, traffic, ports, detail)
- Total: 23 passing

## Reboot API

- Only `/olt/reboot?confirm=true` (no `/restart` alias)
- Sends `reboot system\n` then answers `y\n` to confirmation prompt
- SSH disconnect handled gracefully as success
- Without `confirm=true` returns HTTP 400
