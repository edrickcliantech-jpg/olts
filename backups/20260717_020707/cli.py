import json
import uuid
import os
import re
from pathlib import Path
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, Query, Body
from typing import List, Optional
from sqlalchemy import func
from sqlalchemy.orm import Session
from app.database import get_db
from app.db.models import OLT, CommandLog, OLTCommand
from app.core.ssh_manager import ssh_manager
from app.core.telnet_manager import telnet_manager
from app.services.olt_service import olt_service
from app.api.models.olt import CommandLogResponse
from app.core.auth import get_current_user, require_permission

router = APIRouter(prefix="/cli", tags=["CLI"])


def _get_olt(db: Session, olt_id: Optional[int] = None) -> Optional[OLT]:
    if olt_id:
        return db.query(OLT).filter(OLT.id == olt_id).first()
    return db.query(OLT).first()


def _get_command_credentials(db: Session, olt: OLT) -> tuple[str, str]:
    """Get SSH/Telnet credentials from the OLT's command config"""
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


@router.get(
    "/sessions",
    summary="List past CLI sessions",
    description="Returns all CLI sessions started by the current user, newest first.",
)
async def list_sessions(
    current_user: dict = Depends(get_current_user),
    _: None = Depends(require_permission("manage_cli")),
    db: Session = Depends(get_db),
):
    username = current_user.get("username")
    rows = db.query(
        CommandLog.session_id,
        CommandLog.olt_name,
        CommandLog.olt_host,
        func.min(CommandLog.executed_at).label("created_at"),
        func.count(CommandLog.id).label("command_count"),
    ).filter(
        CommandLog.executed_by == username,
        CommandLog.session_id.isnot(None),
    ).group_by(
        CommandLog.session_id, CommandLog.olt_name, CommandLog.olt_host
    ).order_by(func.min(CommandLog.executed_at).desc()).limit(50).all()

    result = []
    for session_id, olt_name, olt_host, created_at, command_count in rows:
        first = db.query(CommandLog.command).filter(
            CommandLog.session_id == session_id,
            CommandLog.command != "<session-start>",
        ).order_by(CommandLog.executed_at.asc()).first()
        result.append({
            "session_id": session_id,
            "olt_name": olt_name,
            "olt_host": olt_host,
            "created_at": created_at.isoformat() if created_at else None,
            "command_count": command_count - 1 if command_count else 0,
            "first_command": first[0] if first else None,
        })
    return result


@router.post(
    "/session/start",
    summary="Start a new CLI session",
    description="Creates a CLI session, captures the OLT's initial login/enable output, and returns a session_id for subsequent commands. Pass an existing session_id to resume an old session.",
)
async def start_cli_session(
    current_user: dict = Depends(get_current_user),
    _: None = Depends(require_permission("manage_cli")),
    db: Session = Depends(get_db),
    olt_id: Optional[int] = Query(None, description="OLT ID (defaults to first OLT)"),
    session_id: Optional[str] = Query(None, description="Existing session_id to resume (creates new one if omitted)"),
):
    olt = _get_olt(db, olt_id)
    if not olt:
        raise HTTPException(status_code=404, detail="No OLT found")

    try:
        username, password = _get_command_credentials(db, olt)
        conn = ssh_manager.get_connection(olt.host, olt.port, username, password)
        banner = conn.get_init_output()
        current_state = conn.execute("")
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"Failed to connect to OLT: {str(e)}")

    if session_id:
        existing = db.query(CommandLog).filter(
            CommandLog.session_id == session_id,
            CommandLog.command == "<session-start>",
        ).first()
        if not existing:
            raise HTTPException(status_code=404, detail="Session not found")
        if existing.executed_by != current_user.get("username"):
            raise HTTPException(status_code=403, detail="Session belongs to another user")
    else:
        session_id = str(uuid.uuid4())
        log_entry = CommandLog(
            session_id=session_id,
            olt_id=olt.id,
            olt_name=olt.name,
            olt_host=olt.host,
            command="<session-start>",
            output=current_state or "Session started.",
            status="success",
            executed_by=current_user.get("username"),
            executed_at=datetime.now(timezone.utc),
        )
        db.add(log_entry)
        db.commit()

    return {"session_id": session_id, "init_output": current_state or "Session started.", "banner": banner}


@router.post(
    "/session/execute",
    summary="Execute a command within a CLI session",
    description="""
Sends a command to the OLT within an active CLI session. Command and response are logged with the session_id.

See `POST /olt/execute` for the full list of available OLT commands.
""",
)
async def execute_cli_command(
    current_user: dict = Depends(get_current_user),
    _: None = Depends(require_permission("manage_cli")),
    db: Session = Depends(get_db),
    session_id: str = Query(description="CLI session ID from /cli/session/start"),
    command: str = Query(description="The CLI command to execute"),
):
    session_start = db.query(CommandLog).filter(
        CommandLog.session_id == session_id,
        CommandLog.command == "<session-start>",
    ).first()

    if not session_start:
        raise HTTPException(status_code=404, detail="Session not found. Start a session first via /cli/session/start")

    if session_start.executed_by != current_user.get("username"):
        raise HTTPException(status_code=403, detail="Session belongs to another user")

    olt = _get_olt(db, session_start.olt_id)
    if not olt:
        raise HTTPException(status_code=404, detail="OLT not found for this session")

    result = olt_service.execute_custom(command, olt=olt, user_role=current_user.get("role", "user"))

    log_entry = CommandLog(
        session_id=session_id,
        olt_id=olt.id,
        olt_name=olt.name,
        olt_host=olt.host,
        command=command,
        output=result.get("output") if "error" not in result else result.get("details"),
        status="error" if "error" in result else "success",
        executed_by=current_user.get("username"),
        executed_at=datetime.now(timezone.utc),
    )
    db.add(log_entry)
    db.commit()

    if "error" in result:
        raise HTTPException(status_code=400, detail=result)
    return result


@router.get(
    "/session/{session_id}",
    response_model=List[CommandLogResponse],
    summary="Get full CLI session history",
    description="Returns all commands and responses logged for a given CLI session, in chronological order.",
)
async def get_session_history(
    session_id: str,
    current_user: dict = Depends(get_current_user),
    _: None = Depends(require_permission("manage_cli")),
    db: Session = Depends(get_db),
):
    session_start = db.query(CommandLog).filter(
        CommandLog.session_id == session_id,
        CommandLog.command == "<session-start>",
    ).first()

    if not session_start:
        raise HTTPException(status_code=404, detail="Session not found")

    if session_start.executed_by != current_user.get("username"):
        raise HTTPException(status_code=403, detail="Session belongs to another user")

    logs = db.query(CommandLog).filter(
        CommandLog.session_id == session_id
    ).order_by(CommandLog.executed_at.asc()).all()

    return logs


@router.post(
    "/session/log",
    summary="Log a command entry without executing on OLT",
    description="Saves a command + output entry to a CLI session without sending it to the OLT. Used for banners and other captured data.",
)
async def log_command_entry(
    current_user: dict = Depends(get_current_user),
    _: None = Depends(require_permission("manage_cli")),
    db: Session = Depends(get_db),
    session_id: str = Query(description="CLI session ID"),
    command: str = Query(description="Command name or label"),
    output: str = Query(default="", description="Output/response content"),
):
    session_start = db.query(CommandLog).filter(
        CommandLog.session_id == session_id,
        CommandLog.command == "<session-start>",
    ).first()

    if not session_start:
        raise HTTPException(status_code=404, detail="Session not found")

    if session_start.executed_by != current_user.get("username"):
        raise HTTPException(status_code=403, detail="Session belongs to another user")

    olt = _get_olt(db, session_start.olt_id)

    log_entry = CommandLog(
        session_id=session_id,
        olt_id=olt.id if olt else None,
        olt_name=olt.name if olt else None,
        olt_host=olt.host if olt else None,
        command=command,
        output=output,
        status="success",
        executed_by=current_user.get("username"),
        executed_at=datetime.now(timezone.utc),
    )
    db.add(log_entry)
    db.commit()

    return {"status": "ok", "logged": command}


LOGS_DIR = Path(__file__).resolve().parent.parent.parent.parent / "logs"
LOGS_DIR.mkdir(exist_ok=True)


@router.post(
    "/session/save-log",
    summary="Save session log as a .txt file on disk",
    description="Saves the full session log text to a .txt file in the logs/ directory and returns parsed OLT details.",
)
async def save_session_log(
    current_user: dict = Depends(get_current_user),
    _: None = Depends(require_permission("manage_cli")),
    body: dict = Body(...),
):
    log_content = body.get("content", "")
    host = body.get("host", "unknown")

    if not log_content:
        raise HTTPException(status_code=400, detail="No log content provided")

    ts = datetime.now().strftime("%Y%m%d_%H%M%S")
    unique_id = str(uuid.uuid4())[:8]
    filename = f"telnet_{host}_{ts}_{unique_id}.txt"

    filepath = LOGS_DIR / filename
    filepath.write_text(log_content, encoding="utf-8")

    username = ""
    password = ""

    lines = log_content.split("\n")
    for line in lines:
        lower = line.lower().strip()
        if "username:" in lower or "user name:" in lower:
            parts = line.split(":", 1)
            if len(parts) > 1 and parts[1].strip():
                username = parts[1].strip()
        elif "password:" in lower:
            parts = line.split(":", 1)
            if len(parts) > 1 and parts[1].strip():
                password = parts[1].strip()

    if not password:
        for line in lines:
            lower = line.lower().strip()
            if "password:" in lower:
                parts = line.split(":", 1)
                if len(parts) > 1 and parts[1].strip():
                    password = parts[1].strip()
                    break

    return {
        "status": "ok",
        "filename": filename,
        "path": str(filepath),
        "details": {
            "host": host,
            "username": username,
            "password": password,
        },
    }


# ─── Telnet CLI Session Endpoints ────────────────────────────────────────────

@router.get(
    "/telnet/sessions",
    summary="List past Telnet CLI sessions",
    description="Returns all Telnet CLI sessions started by the current user, newest first.",
)
async def list_telnet_sessions(
    current_user: dict = Depends(get_current_user),
    _: None = Depends(require_permission("manage_cli")),
    db: Session = Depends(get_db),
):
    username = current_user.get("username")
    rows = db.query(
        CommandLog.session_id,
        CommandLog.olt_name,
        CommandLog.olt_host,
        func.min(CommandLog.executed_at).label("created_at"),
        func.count(CommandLog.id).label("command_count"),
    ).filter(
        CommandLog.executed_by == username,
        CommandLog.session_id.isnot(None),
        CommandLog.session_id.like("telnet-%"),
    ).group_by(
        CommandLog.session_id, CommandLog.olt_name, CommandLog.olt_host
    ).order_by(func.min(CommandLog.executed_at).desc()).limit(50).all()

    result = []
    for session_id, olt_name, olt_host, created_at, command_count in rows:
        first = db.query(CommandLog.command).filter(
            CommandLog.session_id == session_id,
            CommandLog.command != "<session-start>",
        ).order_by(CommandLog.executed_at.asc()).first()
        result.append({
            "session_id": session_id,
            "olt_name": olt_name,
            "olt_host": olt_host,
            "created_at": created_at.isoformat() if created_at else None,
            "command_count": command_count - 1 if command_count else 0,
            "first_command": first[0] if first else None,
        })
    return result


@router.post(
    "/telnet/session/start",
    summary="Start a new Telnet CLI session",
    description="Creates a Telnet CLI session, connects to OLT via Telnet, captures initial output, and returns a session_id for subsequent commands.",
)
async def start_telnet_session(
    current_user: dict = Depends(get_current_user),
    _: None = Depends(require_permission("manage_cli")),
    db: Session = Depends(get_db),
    olt_id: Optional[int] = Query(None, description="OLT ID (defaults to first OLT)"),
):
    olt = _get_olt(db, olt_id)
    if not olt:
        raise HTTPException(status_code=404, detail="No OLT found")

    session_id = f"telnet-{uuid.uuid4()}"

    username, password = _get_command_credentials(db, olt)
    conn = telnet_manager.get_or_create(
        session_id,
        olt.host,
        olt.port or 23,
        username,
        password,
    )
    if conn is None:
        raise HTTPException(status_code=502, detail=f"Failed to connect to OLT via Telnet: {olt.host}:{olt.port or 23}")

    init_output = conn.execute("", wait=1.0)

    log_entry = CommandLog(
        session_id=session_id,
        olt_id=olt.id,
        olt_name=olt.name,
        olt_host=olt.host,
        command="<session-start>",
        output=init_output or "Telnet session started.",
        status="success",
        executed_by=current_user.get("username"),
        executed_at=datetime.now(timezone.utc),
    )
    db.add(log_entry)
    db.commit()

    return {
        "session_id": session_id,
        "init_output": init_output or "Telnet session started.",
        "olt_name": olt.name,
        "olt_host": olt.host,
    }


@router.post(
    "/telnet/session/execute",
    summary="Execute a command within a Telnet CLI session",
    description="Sends a command to the OLT via Telnet within an active session. Command and response are logged to the command_logs table.",
)
async def execute_telnet_command(
    current_user: dict = Depends(get_current_user),
    _: None = Depends(require_permission("manage_cli")),
    db: Session = Depends(get_db),
    session_id: str = Query(description="Telnet session ID from /cli/telnet/session/start"),
    command: str = Query(description="The CLI command to execute"),
):
    session_start = db.query(CommandLog).filter(
        CommandLog.session_id == session_id,
        CommandLog.command == "<session-start>",
    ).first()

    if not session_start:
        raise HTTPException(status_code=404, detail="Session not found. Start a session first via /cli/telnet/session/start")

    if session_start.executed_by != current_user.get("username"):
        raise HTTPException(status_code=403, detail="Session belongs to another user")

    conn = telnet_manager.get(session_id)
    if conn is None:
        raise HTTPException(status_code=400, detail="Telnet connection lost. Start a new session.")

    olt = _get_olt(db, session_start.olt_id)
    if not olt:
        raise HTTPException(status_code=404, detail="OLT not found for this session")

    try:
        output = conn.execute(command, wait=0.5)
        log_entry = CommandLog(
            session_id=session_id,
            olt_id=olt.id,
            olt_name=olt.name,
            olt_host=olt.host,
            command=command,
            output=output,
            status="success",
            executed_by=current_user.get("username"),
            executed_at=datetime.now(timezone.utc),
        )
        db.add(log_entry)
        db.commit()
        return {"output": output, "command": command, "status": "success"}
    except Exception as e:
        log_entry = CommandLog(
            session_id=session_id,
            olt_id=olt.id,
            olt_name=olt.name,
            olt_host=olt.host,
            command=command,
            output=None,
            status="error",
            executed_by=current_user.get("username"),
            executed_at=datetime.now(timezone.utc),
        )
        db.add(log_entry)
        db.commit()
        raise HTTPException(status_code=400, detail={"error": str(e)})


@router.get(
    "/telnet/session/{session_id}",
    response_model=List[CommandLogResponse],
    summary="Get full Telnet CLI session history",
    description="Returns all commands and responses logged for a given Telnet CLI session, in chronological order.",
)
async def get_telnet_session_history(
    session_id: str,
    current_user: dict = Depends(get_current_user),
    _: None = Depends(require_permission("manage_cli")),
    db: Session = Depends(get_db),
):
    session_start = db.query(CommandLog).filter(
        CommandLog.session_id == session_id,
        CommandLog.command == "<session-start>",
    ).first()

    if not session_start:
        raise HTTPException(status_code=404, detail="Session not found")

    if session_start.executed_by != current_user.get("username"):
        raise HTTPException(status_code=403, detail="Session belongs to another user")

    logs = db.query(CommandLog).filter(
        CommandLog.session_id == session_id
    ).order_by(CommandLog.executed_at.asc()).all()

    return logs


@router.post(
    "/telnet/session/save-log",
    summary="Save Telnet session log as a .txt file on disk",
    description="Saves the full Telnet session log text to a .txt file in the logs/ directory.",
)
async def save_telnet_session_log(
    current_user: dict = Depends(get_current_user),
    _: None = Depends(require_permission("manage_cli")),
    db: Session = Depends(get_db),
    body: dict = Body(...),
):
    session_id = body.get("session_id", "")
    if not session_id:
        raise HTTPException(status_code=400, detail="session_id is required")

    logs = db.query(CommandLog).filter(
        CommandLog.session_id == session_id
    ).order_by(CommandLog.executed_at.asc()).all()

    if not logs:
        raise HTTPException(status_code=404, detail="No logs found for this session")

    # Build formatted log content
    lines = []
    for log in logs:
        ts = log.executed_at.strftime("%Y-%m-%d %H:%M:%S") if log.executed_at else ""
        if log.command == "<session-start>":
            lines.append(f"{'=' * 60}")
            lines.append(f"TELNET SESSION STARTED")
            lines.append(f"OLT: {log.olt_name} ({log.olt_host})")
            lines.append(f"User: {log.executed_by}")
            lines.append(f"Time: {ts}")
            lines.append(f"{'=' * 60}")
            if log.output:
                lines.append(log.output)
            lines.append("")
        else:
            lines.append(f"[{ts}] Command: {log.command}")
            lines.append(f"--- Response ---")
            if log.output:
                lines.append(log.output)
            lines.append(f"--- End ---")
            lines.append("")

    log_content = "\n".join(lines)

    ts = datetime.now().strftime("%Y%m%d_%H%M%S")
    unique_id = str(uuid.uuid4())[:8]
    olt_host = logs[0].olt_host if logs[0].olt_host else "unknown"
    filename = f"telnet_{olt_host}_{ts}_{unique_id}.txt"

    LOGS_DIR = Path(__file__).resolve().parent.parent.parent.parent / "logs"
    LOGS_DIR.mkdir(exist_ok=True)
    filepath = LOGS_DIR / filename
    filepath.write_text(log_content, encoding="utf-8")

    return {
        "status": "ok",
        "filename": filename,
        "path": str(filepath),
        "command_count": len([l for l in logs if l.command != "<session-start>"]),
    }


@router.post(
    "/telnet/session/close",
    summary="Close an active Telnet CLI session",
    description="Closes the Telnet connection and removes it from the connection pool.",
)
async def close_telnet_session(
    current_user: dict = Depends(get_current_user),
    _: None = Depends(require_permission("manage_cli")),
    session_id: str = Query(description="Telnet session ID"),
):
    conn = telnet_manager.get(session_id)
    if conn:
        telnet_manager.remove(session_id)
    return {"status": "closed", "session_id": session_id}
