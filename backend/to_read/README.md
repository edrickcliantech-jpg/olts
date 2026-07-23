# Smart ISP Backend MVP

FastAPI backend for managing a Huawei MA5683T OLT via SSH.

Start here: `to_read/START_HERE.md`

## Quick Start

```powershell
$env:PYTHONPATH = "."
python app/main.py
```

API: `http://localhost:8001` | Swagger: `/docs` | ReDoc: `/redoc`

## Tests

```powershell
$env:PYTHONPATH = "."
python -m pytest
```

Latest: 23 passed.

## Endpoints

- `GET /` - API status
- `GET /olt/info` - OLT system info
- `GET /olt/boards` - Board inventory
- `GET /olt/health` - CPU/memory/temp
- `POST /olt/execute` - Raw CLI command (blacklist-protected)
- `POST /olt/reboot?confirm=true` - Reboot OLT
- `GET /onu/` - List ONUs on a port
- `GET /onu/autofind` - Unregistered ONUs
- `GET /onu/{id}/signal` - Optical signal
- `GET /onu/{id}/traffic` - Traffic stats
- `GET /onu/{id}/ports` - Port status
- `GET /onu/{id}/detail` - ONU detail
- `GET /alarms/` - Active alarms

## Key Features

- Persistent SSH session with `config` mode init
- Auto-handles `---- More ----` pagination and `{ <cr>|... }: ` prompts
- Whole-word regex blacklist for destructive commands
- ONU endpoints: list, autofind, signal, traffic, ports, detail
- Offline ONU monitoring via `GET /onu/?frame=0&slot=0&port=0`
- All 23 tests passing (13 API + 10 parser)

## Firmware Notes

`display ont optical-info` not supported on MA5600V800R018C00. `/onu/{id}/ports` returns empty — `display ont port attribute` only supports CATV, not GPON.
