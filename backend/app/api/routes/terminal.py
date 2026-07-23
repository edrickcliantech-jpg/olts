import json
import logging
from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Query
from app.database import SessionLocal
from app.db.models import OLT, OLTCommand
from app.core.ssh_terminal import SSHTerminal
from app.core.telnet_terminal import TelnetTerminal
from app.core.auth import verify_token
from app.core.config import settings

logger = logging.getLogger(__name__)

router = APIRouter()


def _get_command_credentials(db, olt):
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


@router.websocket("/ws/terminal/{olt_id}")
async def terminal_ws(websocket: WebSocket, olt_id: int, token: str = None):
    # Validate token from query params
    if not token:
        logger.warning(f"WebSocket terminal connection rejected: No token provided")
        await websocket.close(code=4001, reason="Authentication required")
        return
    
    # Skip auth in dev mode if AUTH_ENABLED is False
    if settings.AUTH_ENABLED:
        payload = verify_token(token)
        if payload is None:
            logger.warning(f"WebSocket terminal connection rejected: Invalid token")
            await websocket.close(code=4001, reason="Invalid or expired token")
            return
    
    db = SessionLocal()
    try:
        olt = db.query(OLT).filter(OLT.id == olt_id).first()
        if not olt:
            logger.warning(f"OLT {olt_id} not found")
            await websocket.close(code=4004, reason="OLT not found")
            return

        username, password = _get_command_credentials(db, olt)
        logger.info(f"WebSocket terminal connected for OLT {olt_id} ({olt.name})")
        term = SSHTerminal(websocket)
        await term.connect(olt.host, olt.port, username, password)
    except WebSocketDisconnect:
        logger.info(f"WebSocket terminal disconnected for OLT {olt_id}")
    except Exception as e:
        logger.error(f"Terminal handler error: {e}")
    finally:
        db.close()


@router.websocket("/ws/ssh-test")
async def ssh_test_terminal_ws(
    websocket: WebSocket,
    host: str = Query(...),
    port: int = Query(22),
    token: str = Query(None),
):
    if not token:
        logger.warning("WebSocket ssh-test connection rejected: No token provided")
        await websocket.close(code=4001, reason="Authentication required")
        return

    if settings.AUTH_ENABLED:
        payload = verify_token(token)
        if payload is None:
            logger.warning("WebSocket ssh-test connection rejected: Invalid token")
            await websocket.close(code=4001, reason="Invalid or expired token")
            return

    logger.info(f"WebSocket ssh-test connecting to {host}:{port}")
    term = SSHTerminal(websocket)
    await term.connect(host, port, "", "")


@router.websocket("/ws/telnet")
async def telnet_terminal_ws(
    websocket: WebSocket,
    host: str = Query(...),
    port: int = Query(23),
    username: str = Query(""),
    password: str = Query(""),
    token: str = Query(None),
):
    if not token:
        logger.warning("WebSocket telnet connection rejected: No token provided")
        await websocket.close(code=4001, reason="Authentication required")
        return

    if settings.AUTH_ENABLED:
        payload = verify_token(token)
        if payload is None:
            logger.warning("WebSocket telnet connection rejected: Invalid token")
            await websocket.close(code=4001, reason="Invalid or expired token")
            return

    logger.info(f"WebSocket telnet connecting to {host}:{port}")
    term = TelnetTerminal(websocket)
    await term.connect(host, port, username, password)
