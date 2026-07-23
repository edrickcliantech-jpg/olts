"""Bandwidth management endpoints - DBA Profiles, Traffic Tables, Line Profiles"""
import json
import logging
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, Body
from sqlalchemy.orm import Session
from app.database import get_db
from app.db.models import OLT, OLTCommand
from app.core.auth import get_current_user, require_permission
from app.services.command_executor import CommandExecutor

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/dba-profiles", tags=["Bandwidth Management"])


@router.get("/list")
async def list_dba_profiles(
    olt_id: int,
    current_user: dict = Depends(get_current_user),
    _: None = Depends(require_permission("view_olt")),
    db: Session = Depends(get_db),
):
    """List DBA profiles on an OLT by executing command"""
    olt = db.query(OLT).filter(OLT.id == olt_id).first()
    if not olt:
        raise HTTPException(status_code=404, detail="OLT not found")

    cmd = db.query(OLTCommand).filter(
        OLTCommand.olt_id == olt_id,
        OLTCommand.command_type == "dba_profile_list",
        OLTCommand.is_active == True,
    ).first()

    if not cmd:
        raise HTTPException(status_code=404, detail="DBA profile list command not configured for this OLT. Add it in Settings > OLT Config > Commands.")

    executor = CommandExecutor(db, olt)
    try:
        result = executor.execute("dba_profile_list")
        if not result.get("success"):
            return {"success": False, "message": result.get("error", "Command failed"), "profiles": []}

        output = result.get("data", {}).get("raw_output", "")
        profiles = _parse_dba_profiles(output)
        return {"success": True, "profiles": profiles, "raw_output": output}
    except Exception as e:
        logger.error(f"Error listing DBA profiles: {e}")
        return {"success": False, "message": str(e), "profiles": []}
    finally:
        executor.disconnect()


@router.get("/list-line")
async def list_line_profiles(
    olt_id: int,
    current_user: dict = Depends(get_current_user),
    _: None = Depends(require_permission("view_olt")),
    db: Session = Depends(get_db),
):
    """List line profiles on an OLT by executing command"""
    olt = db.query(OLT).filter(OLT.id == olt_id).first()
    if not olt:
        raise HTTPException(status_code=404, detail="OLT not found")

    cmd = db.query(OLTCommand).filter(
        OLTCommand.olt_id == olt_id,
        OLTCommand.command_type == "line_profile_list",
        OLTCommand.is_active == True,
    ).first()

    if not cmd:
        raise HTTPException(status_code=404, detail="Line profile list command not configured for this OLT.")

    executor = CommandExecutor(db, olt)
    try:
        result = executor.execute("line_profile_list")
        if not result.get("success"):
            return {"success": False, "message": result.get("error", "Command failed"), "profiles": []}

        output = result.get("data", {}).get("raw_output", "")
        profiles = _parse_line_profiles(output)
        return {"success": True, "profiles": profiles, "raw_output": output}
    except Exception as e:
        logger.error(f"Error listing line profiles: {e}")
        return {"success": False, "message": str(e), "profiles": []}
    finally:
        executor.disconnect()


@router.post("/create")
async def create_dba_profile(
    body: dict = Body(...),
    current_user: dict = Depends(get_current_user),
    _: None = Depends(require_permission("manage_olt")),
    db: Session = Depends(get_db),
):
    """Create a new DBA profile by executing command on OLT"""
    olt_id = body.get("olt_id")
    profile_name = body.get("name", "").strip()
    assure_mbps = body.get("assure_mbps", 0)
    max_mbps = body.get("max_mbps", 0)

    if not olt_id:
        raise HTTPException(status_code=400, detail="olt_id is required")
    if not profile_name:
        raise HTTPException(status_code=400, detail="Profile name is required")

    olt = db.query(OLT).filter(OLT.id == olt_id).first()
    if not olt:
        raise HTTPException(status_code=404, detail="OLT not found")

    cmd = db.query(OLTCommand).filter(
        OLTCommand.olt_id == olt_id,
        OLTCommand.command_type == "dba_profile_create",
        OLTCommand.is_active == True,
    ).first()

    if not cmd:
        raise HTTPException(status_code=404, detail="DBA profile create command not configured for this OLT.")

    assure_kbps = int(assure_mbps) * 1024
    max_kbps = int(max_mbps) * 1024

    executor = CommandExecutor(db, olt)
    try:
        command_sequence = json.loads(cmd.command_sequence) if isinstance(cmd.command_sequence, str) else cmd.command_sequence
        if not command_sequence:
            command_sequence = []

        new_sequence = []
        for step in command_sequence:
            new_cmd = step.get("cmd", "")
            new_cmd = new_cmd.replace("{name}", profile_name)
            new_cmd = new_cmd.replace("{assure}", str(assure_kbps))
            new_cmd = new_cmd.replace("{max}", str(max_kbps))
            new_cmd = new_cmd.replace("{assure_mbps}", str(assure_mbps))
            new_cmd = new_cmd.replace("{max_mbps}", str(max_mbps))
            new_sequence.append({"cmd": new_cmd, "desc": step.get("desc", "")})

        result = executor._execute_ssh_direct(new_sequence)
        return {"success": True, "message": f"DBA profile '{profile_name}' created successfully", "output": result}
    except Exception as e:
        logger.error(f"Error creating DBA profile: {e}")
        return {"success": False, "message": str(e)}
    finally:
        executor.disconnect()


@router.delete("/{profile_name}")
async def delete_dba_profile(
    profile_name: str,
    olt_id: int,
    current_user: dict = Depends(get_current_user),
    _: None = Depends(require_permission("manage_olt")),
    db: Session = Depends(get_db),
):
    """Delete a DBA profile by executing command on OLT"""
    olt = db.query(OLT).filter(OLT.id == olt_id).first()
    if not olt:
        raise HTTPException(status_code=404, detail="OLT not found")

    cmd = db.query(OLTCommand).filter(
        OLTCommand.olt_id == olt_id,
        OLTCommand.command_type == "dba_profile_delete",
        OLTCommand.is_active == True,
    ).first()

    if not cmd:
        raise HTTPException(status_code=404, detail="DBA profile delete command not configured for this OLT.")

    executor = CommandExecutor(db, olt)
    try:
        command_sequence = json.loads(cmd.command_sequence) if isinstance(cmd.command_sequence, str) else cmd.command_sequence
        if not command_sequence:
            command_sequence = []

        new_sequence = []
        for step in command_sequence:
            new_cmd = step.get("cmd", "")
            new_cmd = new_cmd.replace("{name}", profile_name)
            new_sequence.append({"cmd": new_cmd, "desc": step.get("desc", "")})

        result = executor._execute_ssh_direct(new_sequence)
        return {"success": True, "message": f"DBA profile '{profile_name}' deleted successfully", "output": result}
    except Exception as e:
        logger.error(f"Error deleting DBA profile: {e}")
        return {"success": False, "message": str(e)}
    finally:
        executor.disconnect()


# ==================== TRAFFIC TABLE ENDPOINTS ====================


@router.get("/traffic-tables")
async def list_traffic_tables(
    olt_id: int,
    current_user: dict = Depends(get_current_user),
    _: None = Depends(require_permission("view_olt")),
    db: Session = Depends(get_db),
):
    """List traffic tables on an OLT"""
    olt = db.query(OLT).filter(OLT.id == olt_id).first()
    if not olt:
        raise HTTPException(status_code=404, detail="OLT not found")

    cmd = db.query(OLTCommand).filter(
        OLTCommand.olt_id == olt_id,
        OLTCommand.command_type == "traffic_table_list",
        OLTCommand.is_active == True,
    ).first()

    if not cmd:
        raise HTTPException(status_code=404, detail="Traffic table list command not configured. Add it in Settings > OLT Config > Commands.")

    executor = CommandExecutor(db, olt)
    try:
        result = executor.execute("traffic_table_list")
        if not result.get("success"):
            return {"success": False, "message": result.get("error", "Command failed"), "tables": []}

        output = result.get("data", {}).get("raw_output", "")
        tables = _parse_traffic_tables(output)
        return {"success": True, "tables": tables, "raw_output": output}
    except Exception as e:
        logger.error(f"Error listing traffic tables: {e}")
        return {"success": False, "message": str(e), "tables": []
    }
    finally:
        executor.disconnect()


@router.post("/traffic-tables/create")
async def create_traffic_table(
    body: dict = Body(...),
    current_user: dict = Depends(get_current_user),
    _: None = Depends(require_permission("manage_olt")),
    db: Session = Depends(get_db),
):
    """Create a new traffic table on OLT"""
    olt_id = body.get("olt_id")
    name = body.get("name", "").strip()
    cir = body.get("cir", 0)
    pir = body.get("pir", 0)
    cbs = body.get("cbs", 640000)
    pbs = body.get("pbs", 640000)
    index = body.get("index")

    if not olt_id:
        raise HTTPException(status_code=400, detail="olt_id is required")
    if not name:
        raise HTTPException(status_code=400, detail="Name is required")

    olt = db.query(OLT).filter(OLT.id == olt_id).first()
    if not olt:
        raise HTTPException(status_code=404, detail="OLT not found")

    cmd = db.query(OLTCommand).filter(
        OLTCommand.olt_id == olt_id,
        OLTCommand.command_type == "traffic_table_create",
        OLTCommand.is_active == True,
    ).first()

    if not cmd:
        raise HTTPException(status_code=404, detail="Traffic table create command not configured. Add it in Settings > OLT Config > Commands.")

    executor = CommandExecutor(db, olt)
    try:
        command_sequence = json.loads(cmd.command_sequence) if isinstance(cmd.command_sequence, str) else cmd.command_sequence
        if not command_sequence:
            command_sequence = []

        new_sequence = []
        for step in command_sequence:
            new_cmd = step.get("cmd", "")
            new_cmd = new_cmd.replace("{name}", name)
            new_cmd = new_cmd.replace("{cir}", str(cir))
            new_cmd = new_cmd.replace("{pir}", str(pir))
            new_cmd = new_cmd.replace("{cbs}", str(cbs))
            new_cmd = new_cmd.replace("{pbs}", str(pbs))
            if index is not None:
                new_cmd = new_cmd.replace("{index}", str(index))
            new_sequence.append({"cmd": new_cmd, "desc": step.get("desc", "")})

        result = executor._execute_ssh_direct(new_sequence)
        return {"success": True, "message": f"Traffic table '{name}' created successfully", "output": result}
    except Exception as e:
        logger.error(f"Error creating traffic table: {e}")
        return {"success": False, "message": str(e)}
    finally:
        executor.disconnect()


@router.delete("/traffic-tables/{index}")
async def delete_traffic_table(
    index: int,
    olt_id: int,
    current_user: dict = Depends(get_current_user),
    _: None = Depends(require_permission("manage_olt")),
    db: Session = Depends(get_db),
):
    """Delete a traffic table from OLT"""
    olt = db.query(OLT).filter(OLT.id == olt_id).first()
    if not olt:
        raise HTTPException(status_code=404, detail="OLT not found")

    cmd = db.query(OLTCommand).filter(
        OLTCommand.olt_id == olt_id,
        OLTCommand.command_type == "traffic_table_delete",
        OLTCommand.is_active == True,
    ).first()

    if not cmd:
        raise HTTPException(status_code=404, detail="Traffic table delete command not configured. Add it in Settings > OLT Config > Commands.")

    executor = CommandExecutor(db, olt)
    try:
        command_sequence = json.loads(cmd.command_sequence) if isinstance(cmd.command_sequence, str) else cmd.command_sequence
        if not command_sequence:
            command_sequence = []

        new_sequence = []
        for step in command_sequence:
            new_cmd = step.get("cmd", "")
            new_cmd = new_cmd.replace("{index}", str(index))
            new_sequence.append({"cmd": new_cmd, "desc": step.get("desc", "")})

        result = executor._execute_ssh_direct(new_sequence)
        return {"success": True, "message": f"Traffic table index {index} deleted successfully", "output": result}
    except Exception as e:
        logger.error(f"Error deleting traffic table: {e}")
        return {"success": False, "message": str(e)}
    finally:
        executor.disconnect()


# ==================== LINE PROFILE ENDPOINTS ====================


@router.post("/line-profiles/create")
async def create_line_profile(
    body: dict = Body(...),
    current_user: dict = Depends(get_current_user),
    _: None = Depends(require_permission("manage_olt")),
    db: Session = Depends(get_db),
):
    """Create a new line profile on OLT"""
    olt_id = body.get("olt_id")
    name = body.get("name", "").strip()
    dba_profile_id = body.get("dba_profile_id")
    vlan = body.get("vlan")
    index = body.get("index")

    if not olt_id:
        raise HTTPException(status_code=400, detail="olt_id is required")
    if not name:
        raise HTTPException(status_code=400, detail="Name is required")
    if dba_profile_id is None:
        raise HTTPException(status_code=400, detail="dba_profile_id is required")

    olt = db.query(OLT).filter(OLT.id == olt_id).first()
    if not olt:
        raise HTTPException(status_code=404, detail="OLT not found")

    cmd = db.query(OLTCommand).filter(
        OLTCommand.olt_id == olt_id,
        OLTCommand.command_type == "line_profile_create",
        OLTCommand.is_active == True,
    ).first()

    if not cmd:
        raise HTTPException(status_code=404, detail="Line profile create command not configured. Add it in Settings > OLT Config > Commands.")

    executor = CommandExecutor(db, olt)
    try:
        command_sequence = json.loads(cmd.command_sequence) if isinstance(cmd.command_sequence, str) else cmd.command_sequence
        if not command_sequence:
            command_sequence = []

        new_sequence = []
        for step in command_sequence:
            new_cmd = step.get("cmd", "")
            new_cmd = new_cmd.replace("{name}", name)
            new_cmd = new_cmd.replace("{dba_profile_id}", str(dba_profile_id))
            if vlan is not None:
                new_cmd = new_cmd.replace("{vlan}", str(vlan))
            if index is not None:
                new_cmd = new_cmd.replace("{index}", str(index))
            new_sequence.append({"cmd": new_cmd, "desc": step.get("desc", "")})

        result = executor._execute_ssh_direct(new_sequence)
        return {"success": True, "message": f"Line profile '{name}' created successfully", "output": result}
    except Exception as e:
        logger.error(f"Error creating line profile: {e}")
        return {"success": False, "message": str(e)}
    finally:
        executor.disconnect()


@router.delete("/line-profiles/{profile_name}")
async def delete_line_profile(
    profile_name: str,
    olt_id: int,
    current_user: dict = Depends(get_current_user),
    _: None = Depends(require_permission("manage_olt")),
    db: Session = Depends(get_db),
):
    """Delete a line profile from OLT"""
    olt = db.query(OLT).filter(OLT.id == olt_id).first()
    if not olt:
        raise HTTPException(status_code=404, detail="OLT not found")

    cmd = db.query(OLTCommand).filter(
        OLTCommand.olt_id == olt_id,
        OLTCommand.command_type == "line_profile_delete",
        OLTCommand.is_active == True,
    ).first()

    if not cmd:
        raise HTTPException(status_code=404, detail="Line profile delete command not configured. Add it in Settings > OLT Config > Commands.")

    executor = CommandExecutor(db, olt)
    try:
        command_sequence = json.loads(cmd.command_sequence) if isinstance(cmd.command_sequence, str) else cmd.command_sequence
        if not command_sequence:
            command_sequence = []

        new_sequence = []
        for step in command_sequence:
            new_cmd = step.get("cmd", "")
            new_cmd = new_cmd.replace("{name}", profile_name)
            new_sequence.append({"cmd": new_cmd, "desc": step.get("desc", "")})

        result = executor._execute_ssh_direct(new_sequence)
        return {"success": True, "message": f"Line profile '{profile_name}' deleted successfully", "output": result}
    except Exception as e:
        logger.error(f"Error deleting line profile: {e}")
        return {"success": False, "message": str(e)}
    finally:
        executor.disconnect()


# ==================== PARSING FUNCTIONS ====================


def _parse_traffic_tables(output: str) -> list:
    """Parse traffic table listing from OLT output.
    Expected format: traffic table ip index 31 name "IPOE_50M_DOWN" cir 51200 cbs 640000 pir 51200 pbs 640000 ...
    """
    tables = []
    if not output:
        return tables

    lines = output.strip().split("\n")
    for line in lines:
        line = line.strip()
        if not line or line.startswith("-") or "traffic table" not in line.lower():
            continue

        # Extract fields using string parsing
        try:
            # Find index
            idx_start = line.find("index ")
            if idx_start == -1:
                continue
            idx_val = line[idx_start + 6:].split()[0]

            # Find name (in quotes)
            name_start = line.find('"')
            name_end = line.find('"', name_start + 1)
            name_val = line[name_start + 1:name_end] if name_start != -1 and name_end != -1 else ""

            # Find cir
            cir_start = line.find("cir ")
            cir_val = line[cir_start + 4:].split()[0] if cir_start != -1 else ""

            # Find pir
            pir_start = line.find("pir ")
            pir_val = line[pir_start + 4:].split()[0] if pir_start != -1 else ""

            tables.append({
                "index": int(idx_val),
                "name": name_val,
                "cir": int(cir_val) if cir_val.isdigit() else 0,
                "pir": int(pir_val) if pir_val.isdigit() else 0,
            })
        except (ValueError, IndexError):
            continue

    return tables


def _parse_line_profiles(output: str) -> list:
    """Parse line profile listing from OLT output"""
    profiles = []
    if not output:
        return profiles

    lines = output.strip().split("\n")
    for line in lines:
        line = line.strip()
        if not line or line.startswith("-") or "profile" in line.lower() and ("ID" in line or "Name" in line):
            continue

        parts = line.split()
        if len(parts) >= 2:
            try:
                profile_id = int(parts[0]) if parts[0].isdigit() else None
                if profile_id is not None:
                    profiles.append({
                        "id": profile_id,
                        "name": parts[1] if len(parts) > 1 else "",
                    })
            except (ValueError, IndexError):
                continue

    return profiles
