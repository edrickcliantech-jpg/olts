from datetime import datetime, timezone
import asyncio
from fastapi import APIRouter, Depends, HTTPException, Query, Body
from typing import List, Optional
from sqlalchemy.orm import Session
from app.database import get_db
from app.db.models import OLT, CommandLog, GraphConfig, OLTCommand
from app.services.olt_service import olt_service
from app.api.models.olt import OLTInfo, BoardInfo, OLTHealth, OLTRecordResponse, OLTCreate, OLTUpdate, CommandLogResponse, GraphConfigResponse, GraphConfigCreate, GraphConfigUpdate, GraphValueResponse
from app.core.auth import get_current_user, require_permission, has_full_access
from app.core.ssh_manager import ssh_manager
from app.core.telnet_manager import telnet_manager
from app.core.ping import icmp_ping
import json
import socket
import select
import time
import re

router = APIRouter(prefix="/olt", tags=["OLT"])


def _parse_olt_info(output: str | None) -> tuple[str | None, str | None]:
    if not output:
        return None, None
    brand = None
    model = None
    lower = output.lower()
    if "huawei" in lower or "ma56" in lower or "ma58" in lower:
        brand = "Huawei"
    elif "zte" in lower or "zxa" in lower:
        brand = "ZTE"
    elif "vsol" in lower or "vols" in lower:
        brand = "VSOL"
    elif "fiberhome" in lower or "an5" in lower:
        brand = "FiberHome"
    elif "nokia" in lower or "isam" in lower:
        brand = "Nokia"
    elif "calix" in lower:
        brand = "Calix"
    product_match = re.search(r"PRODUCT\s*:\s*(\S+)", output, re.IGNORECASE)
    if product_match:
        model = product_match.group(1)
    else:
        model_match = re.search(r"(MA\d+\S*|VSOL\d+\S*|ZXA\d+\S*|AN5\d+\S*|E\d{2,}\S*)", output, re.IGNORECASE)
        if model_match:
            model = model_match.group(1)
    return brand, model


def _get_olt(db: Session, olt_id: Optional[int] = None) -> Optional[OLT]:
    if olt_id:
        return db.query(OLT).filter(OLT.id == olt_id).first()
    return db.query(OLT).first()


def _get_command_credentials(db: Session, olt: OLT) -> tuple[str, str]:
    cmd = db.query(OLTCommand).filter(
        OLTCommand.olt_id == olt.id,
        OLTCommand.is_active == True
    ).first()
    if cmd and cmd.command_sequence:
        try:
            seq = json.loads(cmd.command_sequence) if isinstance(cmd.command_sequence, str) else cmd.command_sequence
            steps = [s for s in seq if s.get("cmd")]
            username = steps[0].get("cmd", "") if len(steps) >= 1 else ""
            password = steps[1].get("cmd", "") if len(steps) >= 2 else ""
            return username, password
        except (json.JSONDecodeError, AttributeError, IndexError):
            pass
    return "", ""


def _test_telnet_connection(host: str, port: int, username: str, password: str) -> dict:
    conn = None
    try:
        conn = telnet_manager.get_connection(host, port, username, password)
        output = conn.execute("display version")
        if not output.strip():
            output = conn.execute("show version")
        return {"success": True, "output": output, "message": "Telnet connection successful"}
    except Exception as e:
        return {"success": False, "output": None, "message": str(e)}
    finally:
        if conn:
            conn.close()


def _test_telnet_connection_with_command(host: str, port: int, username: str, password: str, command: str = "") -> dict:
    """Test telnet connection and optionally run a command"""
    conn = None
    try:
        conn = telnet_manager.get_connection(host, port, username, password)
        cmd_to_run = command or "display version"
        output = conn.execute(cmd_to_run)
        return {"success": True, "output": output, "message": "Command executed successfully"}
    except Exception as e:
        return {"success": False, "output": None, "message": str(e)}
    finally:
        if conn:
            conn.close()


def _test_telnet_connection_with_sequence(host: str, port: int, username: str, password: str, steps: list) -> dict:
    """Test telnet connection with a sequence of commands"""
    try:
        result = telnet_manager.execute_sequence(host, port, username, password, steps)
        return result
    except Exception as e:
        return {"success": False, "output": None, "message": str(e)}


def _test_telnet_connection_with_sequence(host: str, port: int, username: str, password: str, steps: list) -> dict:
    """Test telnet connection with a sequence of commands"""
    import socket
    import time
    try:
        sock = socket.create_connection((host, port), timeout=5)
        buf = b""
        for _ in range(20):
            data = sock.recv(4096)
            if not data:
                break
            buf += data
            lower = buf.decode("utf-8", errors="ignore").lower()
            if "username" in lower or "login" in lower:
                break
            time.sleep(0.3)

        initial = buf.decode("utf-8", errors="ignore")
        
        # Try to login if we see a login prompt
        if "username" in initial.lower() or "login" in initial.lower():
            # Use provided username or first step with "username" desc
            login_user = username
            login_pass = password
            
            if not login_user:
                for step in steps:
                    desc = (step.get("desc", "") or "").lower()
                    if "username" in desc or "user" in desc:
                        login_user = step.get("cmd", "")
                        break
            
            if not login_pass:
                for step in steps:
                    desc = (step.get("desc", "") or "").lower()
                    if "password" in desc or "pass" in desc:
                        login_pass = step.get("cmd", "")
                        break

            if login_user:
                sock.sendall((login_user + "\n").encode())
                time.sleep(0.5)
                buf2 = sock.recv(4096).decode("utf-8", errors="ignore")
                if "password" in buf2.lower() and login_pass:
                    sock.sendall((login_pass + "\n").encode())
                    time.sleep(0.5)
                    buf3 = sock.recv(4096).decode("utf-8", errors="ignore")
                    if "incorrect" in buf3.lower() or "invalid" in buf3.lower():
                        sock.close()
                        return {"success": False, "message": "Authentication failed", "output": buf3}

        # Execute remaining commands in sequence
        outputs = []
        for step in steps:
            cmd = step.get("cmd", "").strip()
            desc = (step.get("desc", "") or "").lower()
            # Skip login steps (already handled above)
            if "username" in desc or "password" in desc or "user" in desc or "pass" in desc:
                continue
            if not cmd:
                continue
            try:
                sock.sendall((cmd + "\n").encode())
                time.sleep(1)
                output = sock.recv(8192).decode("utf-8", errors="ignore")
                outputs.append(f"$ {cmd}\n{output}")
            except Exception:
                break

        sock.close()
        full_output = "\n\n".join(outputs) if outputs else initial
        return {"success": True, "message": "Commands executed successfully", "output": full_output}

    except socket.timeout:
        return {"success": False, "message": f"Connection timed out ({host}:{port})", "output": None}
    except Exception as e:
        return {"success": False, "message": str(e), "output": None}


# ============================================================
# Graph Configs
# ============================================================

@router.get(
    "/graph-configs",
    response_model=List[GraphConfigResponse],
    summary="List configured graphs for an OLT",
)
async def list_graph_configs(
    current_user: dict = Depends(get_current_user),
    _: None = Depends(require_permission("view_olt")),
    db: Session = Depends(get_db),
    olt_id: Optional[int] = Query(None, description="OLT ID"),
):
    if not olt_id:
        raise HTTPException(status_code=400, detail="olt_id is required")
    configs = db.query(GraphConfig).filter(GraphConfig.olt_id == olt_id).order_by(GraphConfig.position).all()
    return configs


@router.post(
    "/graph-configs",
    response_model=GraphConfigResponse,
    status_code=201,
    summary="Add a graph to an OLT dashboard (admin only)",
)
async def create_graph_config(
    body: GraphConfigCreate,
    current_user: dict = Depends(get_current_user),
    _: None = Depends(require_permission("manage_olt")),
    db: Session = Depends(get_db),
):
    max_pos = db.query(GraphConfig).filter(GraphConfig.olt_id == body.olt_id).count()
    config = GraphConfig(
        olt_id=body.olt_id,
        label=body.label,
        command=body.command,
        regex=body.regex,
        position=max_pos,
    )
    db.add(config)
    db.commit()
    db.refresh(config)
    return config


@router.put(
    "/graph-configs/{config_id}",
    response_model=GraphConfigResponse,
    summary="Edit a graph config (admin only)",
)
async def update_graph_config(
    config_id: int,
    body: GraphConfigUpdate,
    current_user: dict = Depends(get_current_user),
    _: None = Depends(require_permission("manage_olt")),
    db: Session = Depends(get_db),
):
    config = db.query(GraphConfig).filter(GraphConfig.id == config_id).first()
    if not config:
        raise HTTPException(status_code=404, detail="Graph config not found")
    if body.label is not None:
        config.label = body.label
    if body.command is not None:
        config.command = body.command
    if body.regex is not None:
        config.regex = body.regex
    db.commit()
    db.refresh(config)
    return config


@router.delete(
    "/graph-configs/{config_id}",
    status_code=204,
    summary="Remove a graph from the dashboard (admin only)",
)
async def delete_graph_config(
    config_id: int,
    current_user: dict = Depends(get_current_user),
    _: None = Depends(require_permission("manage_olt")),
    db: Session = Depends(get_db),
):
    config = db.query(GraphConfig).filter(GraphConfig.id == config_id).first()
    if not config:
        raise HTTPException(status_code=404, detail="Graph config not found")
    db.delete(config)
    db.commit()


@router.get(
    "/graph-configs/{config_id}/value",
    response_model=GraphValueResponse,
    summary="Fetch current value for a single graph config",
)
async def get_graph_value(
    config_id: int,
    current_user: dict = Depends(get_current_user),
    _: None = Depends(require_permission("view_olt")),
    db: Session = Depends(get_db),
):
    config = db.query(GraphConfig).filter(GraphConfig.id == config_id).first()
    if not config:
        raise HTTPException(status_code=404, detail="Graph config not found")
    olt = db.query(OLT).filter(OLT.id == config.olt_id).first()
    if not olt:
        return GraphValueResponse(config_id=config_id, value=None, raw_output="OLT not found")
    try:
        username, password = _get_command_credentials(db, olt)
        raw = ssh_manager.execute_command(olt.host, olt.port, username, password, config.command)
        match = __import__("re").search(config.regex, raw)
        if match:
            return GraphValueResponse(config_id=config_id, value=float(match.group(1)), raw_output=raw)
        return GraphValueResponse(config_id=config_id, value=None, raw_output=raw)
    except Exception as e:
        return GraphValueResponse(config_id=config_id, value=None, raw_output=str(e))


@router.post(
    "/graph-configs/batch-value",
    response_model=List[GraphValueResponse],
    summary="Fetch values for multiple graph configs at once",
)
async def batch_graph_values(
    body: dict,
    current_user: dict = Depends(get_current_user),
    _: None = Depends(require_permission("view_olt")),
    db: Session = Depends(get_db),
):
    config_ids = body.get("config_ids", [])
    if not config_ids:
        return []
    configs = db.query(GraphConfig).filter(GraphConfig.id.in_(config_ids)).all()
    results = []
    for config in configs:
        olt = db.query(OLT).filter(OLT.id == config.olt_id).first()
        if not olt:
            results.append(GraphValueResponse(config_id=config.id, value=None, raw_output="OLT not found"))
            continue
        try:
            username, password = _get_command_credentials(db, olt)
            raw = ssh_manager.execute_command(olt.host, olt.port, username, password, config.command)
            match = __import__("re").search(config.regex, raw)
            if match:
                results.append(GraphValueResponse(config_id=config.id, value=float(match.group(1)), raw_output=raw))
            else:
                results.append(GraphValueResponse(config_id=config.id, value=None, raw_output=raw))
        except Exception as e:
            results.append(GraphValueResponse(config_id=config.id, value=None, raw_output=str(e)))
    return results


# ============================================================
# OLT Device CRUD
# ============================================================

@router.get(
    "/list",
    response_model=List[OLTRecordResponse],
    summary="List all OLT devices",
)
async def list_olts(
    current_user: dict = Depends(get_current_user),
    _: None = Depends(require_permission("view_olt")),
    db: Session = Depends(get_db),
):
    return db.query(OLT).all()


@router.get(
    "/ping",
    summary="Ping a single OLT device",
)
async def ping_olt(
    current_user: dict = Depends(get_current_user),
    _: None = Depends(require_permission("view_olt")),
    db: Session = Depends(get_db),
    olt_id: Optional[int] = Query(None, description="OLT ID (defaults to first OLT)"),
):
    olt = _get_olt(db, olt_id)
    if not olt:
        raise HTTPException(status_code=404, detail="OLT not found")
    online = await asyncio.to_thread(icmp_ping, olt.host)
    return {"online": online}


@router.get(
    "/ping-all",
    summary="Ping all OLT devices",
)
async def ping_all_olts(
    current_user: dict = Depends(get_current_user),
    _: None = Depends(require_permission("view_olt")),
    db: Session = Depends(get_db),
):
    olts = db.query(OLT).all()
    if not olts:
        return {}
    hosts = [(olt.id, olt.host) for olt in olts]
    results: dict[int, bool] = {}
    async def _ping(olt_id: int, host: str):
        results[olt_id] = await asyncio.to_thread(icmp_ping, host)
    await asyncio.gather(*[_ping(oid, h) for oid, h in hosts])
    return results


@router.post(
    "",
    response_model=OLTRecordResponse,
    status_code=201,
    summary="Add a new OLT device",
)
async def create_olt(
    body: OLTCreate,
    current_user: dict = Depends(get_current_user),
    _: None = Depends(require_permission("manage_olt")),
    db: Session = Depends(get_db),
):
    if body.name and db.query(OLT).filter(OLT.name == body.name).first():
        raise HTTPException(status_code=400, detail="An OLT with this name already exists")
    olt = OLT(
        host=body.host,
        port=body.port,
        name=body.name,
        location=body.location,
        vendor=body.vendor,
        model=body.model,
        connection_type=body.connection_type,
    )
    db.add(olt)
    db.commit()
    db.refresh(olt)
    return olt


@router.put(
    "/{olt_id}",
    response_model=OLTRecordResponse,
    summary="Update an OLT device",
)
async def update_olt(
    olt_id: int,
    body: OLTUpdate,
    current_user: dict = Depends(get_current_user),
    _: None = Depends(require_permission("manage_olt")),
    db: Session = Depends(get_db),
):
    olt = db.query(OLT).filter(OLT.id == olt_id).first()
    if not olt:
        raise HTTPException(status_code=404, detail="OLT not found")
    if body.name and body.name != olt.name and db.query(OLT).filter(OLT.name == body.name).first():
        raise HTTPException(status_code=400, detail="An OLT with this name already exists")
    update_data = body.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(olt, field, value)
    db.commit()
    db.refresh(olt)
    return olt


@router.delete(
    "/{olt_id}",
    status_code=204,
    summary="Delete an OLT device",
)
async def delete_olt(
    olt_id: int,
    current_user: dict = Depends(get_current_user),
    _: None = Depends(require_permission("manage_olt")),
    db: Session = Depends(get_db),
):
    olt = db.query(OLT).filter(OLT.id == olt_id).first()
    if not olt:
        raise HTTPException(status_code=404, detail="OLT not found")
    db.query(OLTCommand).filter(OLTCommand.olt_id == olt_id).update({OLTCommand.olt_id: None})
    db.delete(olt)
    db.commit()


@router.post(
    "/{olt_id}/test",
    summary="Test connection to OLT (SSH or Telnet)",
)
async def test_olt_connection(
    olt_id: int,
    current_user: dict = Depends(get_current_user),
    _: None = Depends(require_permission("manage_olt")),
    db: Session = Depends(get_db),
):
    olt = db.query(OLT).filter(OLT.id == olt_id).first()
    if not olt:
        raise HTTPException(status_code=404, detail="OLT not found")
    try:
        username, password = _get_command_credentials(db, olt)
        if olt.connection_type == "telnet":
            result = _test_telnet_connection(olt.host, olt.port, username, password)
            return {"success": result["success"], "output": result.get("output"), "message": result["message"]}
        try:
            raw = ssh_manager.execute_command(olt.host, olt.port, username, password, "display version")
            return {"success": True, "output": raw, "message": "Connection successful"}
        finally:
            ssh_manager.release(olt.host, olt.port, username)
    except Exception as e:
        return {"success": False, "output": None, "message": str(e)}


@router.post(
    "/test-command",
    summary="Test a command on a not-yet-saved OLT",
    description="Connects to host, runs the first command from the sequence, and returns output. Used to verify command works before saving.",
)
async def test_command(
    body: dict = Body(...),
    current_user: dict = Depends(get_current_user),
    _: None = Depends(require_permission("manage_olt")),
    db: Session = Depends(get_db),
):
    import json
    from app.db.models import OLTCommand

    host = body.get("host", "")
    port = int(body.get("port", 22))
    connection_type = body.get("connection_type", "ssh")
    olt_id = body.get("olt_id")
    command_type = body.get("command_type", "login")

    # Allow frontend to send credentials and command_sequence directly (fallback)
    req_username = body.get("username", "")
    req_password = body.get("password", "")
    req_sequence = body.get("command_sequence", None)

    if not host:
        raise HTTPException(status_code=400, detail="host is required")

    # Try to find command config from DB
    cmd = None
    if olt_id:
        cmd = db.query(OLTCommand).filter(
            OLTCommand.olt_id == olt_id,
            OLTCommand.command_type == command_type,
            OLTCommand.connection_type == connection_type,
            OLTCommand.is_active == True,
        ).first()
    else:
        cmd = db.query(OLTCommand).filter(
            OLTCommand.command_type == command_type,
            OLTCommand.connection_type == connection_type,
            OLTCommand.is_active == True,
        ).first()

    # Get credentials from request body or command sequence
    username = req_username
    password = req_password
    command_sequence = None

    if cmd:
        try:
            command_sequence = json.loads(cmd.command_sequence) if isinstance(cmd.command_sequence, str) else cmd.command_sequence
        except (json.JSONDecodeError, AttributeError):
            command_sequence = None
        if not username and command_sequence:
            steps_with_cmd = [s for s in command_sequence if s.get("cmd")]
            if len(steps_with_cmd) >= 1:
                username = steps_with_cmd[0].get("cmd", "")
            if len(steps_with_cmd) >= 2:
                password = steps_with_cmd[1].get("cmd", "")

    # Fallback: use credentials from frontend request
    if not command_sequence and req_sequence:
        try:
            command_sequence = req_sequence if isinstance(req_sequence, list) else json.loads(req_sequence)
        except (json.JSONDecodeError, AttributeError):
            command_sequence = None

    if connection_type == "telnet":
        conn = None
        try:
            steps = command_sequence or []
            if not steps:
                return {"success": False, "message": "No command sequence defined for this command"}

            credential_indices = set()
            if cmd and not req_username and steps:
                credential_indices.add(0)
            if cmd and not req_password and len(steps) > 1:
                credential_indices.add(1)

            filtered_steps = [step for idx, step in enumerate(steps) if idx not in credential_indices]
            conn = telnet_manager.get_connection(host, port or 23, username, password)
            result = telnet_manager.execute_sequence(host, port or 23, username, password, filtered_steps)
            return {"success": result["success"], "message": result["message"], "output": result.get("output")}
        except Exception as e:
            return {"success": False, "output": None, "message": str(e)}
        finally:
            if conn:
                conn.close()

    # For SSH
    if not username:
        return {"success": False, "output": None, "message": "No SSH credentials. Set username/password in command config or pass them in the request."}

    from app.core.ssh_manager import ssh_manager

    conn = None
    try:
        conn = ssh_manager.get_connection(host, port or 22, username, password)
        init_output = conn.get_init_output()

        steps = command_sequence or []
        if not steps:
            return {"success": False, "message": "No command sequence defined for this command"}

        credential_indices = set()
        if steps:
            credential_indices.add(0)
        if len(steps) > 1:
            credential_indices.add(1)

        outputs = [f"Connected to {host}:{port or 22} as {username}", init_output]
        for idx, step in enumerate(steps):
            if idx in credential_indices:
                continue
            step_cmd = step.get("cmd", "").strip()
            step_desc = (step.get("desc", "") or "").lower()
            if not step_cmd:
                continue
            if "username" in step_desc or "user" in step_desc:
                continue
            if "password" in step_desc or "pass" in step_desc:
                continue
            output = conn.execute(step_cmd)
            outputs.append(f"$ {step_cmd}\n{output}")

        full_output = "\n\n".join(outputs)
        brand, model = _parse_olt_info(full_output)
        return {
            "success": True,
            "output": full_output,
            "message": "Command executed successfully",
            "vendor": brand,
            "model": model,
        }
    except Exception as e:
        return {"success": False, "output": None, "message": str(e)}
    finally:
        if conn:
            ssh_manager.release(host, port or 22, username)

