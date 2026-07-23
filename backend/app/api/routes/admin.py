from fastapi import APIRouter, Depends, HTTPException
from typing import List
from sqlalchemy.orm import Session
from pydantic import BaseModel
from app.database import get_db
from app.db.models import User, Role, Permission, OLTCommand, OLT
from app.services.command_executor import CommandExecutor
from app.core.auth import get_current_user, get_password_hash, require_permission
from app.core.events import realtime_bus


class CreateUserRequest(BaseModel):
    username: str
    password: str
    display_name: str | None = None
    email: str | None = None
    role: str = "admin"


class UpdateUserRequest(BaseModel):
    username: str | None = None
    password: str | None = None
    display_name: str | None = None
    email: str | None = None
    role: str | None = None


router = APIRouter(prefix="/admin", tags=["Admin"])


def _validate_role(role: str | None, db: Session):
    if role is not None:
        existing = db.query(Role).filter(Role.name == role).first()
        if not existing:
            raise HTTPException(status_code=400, detail=f"Invalid role '{role}'. Must be an existing role.")


# ============================================================
# User Endpoints
# ============================================================

@router.get(
    "/users",
    summary="List all users (admin only)",
)
async def list_users(
    current_user: dict = Depends(get_current_user),
    _: None = Depends(require_permission("manage_users")),
    db: Session = Depends(get_db),
):
    users = db.query(User).all()
    return [
        {
            "id": u.id,
            "username": u.username,
            "display_name": u.display_name,
            "email": u.email,
            "role": u.role,
            "created_at": u.created_at.isoformat() if u.created_at else None,
            "password_exists": bool(u.password_hash),
        }
        for u in users
    ]


@router.post(
    "/users",
    status_code=201,
    summary="Create a new user (admin only)",
)
async def create_user(
    body: CreateUserRequest,
    current_user: dict = Depends(get_current_user),
    _: None = Depends(require_permission("manage_users")),
    db: Session = Depends(get_db),
):
    existing = db.query(User).filter(User.username == body.username).first()
    if existing:
        raise HTTPException(status_code=400, detail="Username already exists")
    _validate_role(body.role, db)
    user = User(
        username=body.username,
        password_hash=get_password_hash(body.password),
        display_name=body.display_name,
        email=body.email,
        role=body.role,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    realtime_bus.fire("users:changed")
    return {
        "id": user.id,
        "username": user.username,
        "display_name": user.display_name,
        "email": user.email,
        "role": user.role,
        "created_at": user.created_at.isoformat() if user.created_at else None,
        "password_exists": bool(user.password_hash),
    }


@router.put(
    "/users/{user_id}",
    summary="Update a user's details (admin only)",
)
async def update_user(
    user_id: int,
    body: UpdateUserRequest,
    current_user: dict = Depends(get_current_user),
    _: None = Depends(require_permission("manage_users")),
    db: Session = Depends(get_db),
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    update_data = body.model_dump(exclude_unset=True)
    if "username" in update_data and update_data["username"] is not None:
        existing = db.query(User).filter(User.username == update_data["username"], User.id != user_id).first()
        if existing:
            raise HTTPException(status_code=400, detail="Username already taken")
    if "role" in update_data and update_data["role"] is not None:
        _validate_role(update_data["role"], db)
    if "password" in update_data:
        if update_data["password"] is not None:
            user.password_hash = get_password_hash(update_data["password"])
        del update_data["password"]
    for field, value in update_data.items():
        setattr(user, field, value)
    db.commit()
    db.refresh(user)
    realtime_bus.fire("users:changed")
    return {
        "id": user.id,
        "username": user.username,
        "display_name": user.display_name,
        "email": user.email,
        "role": user.role,
        "created_at": user.created_at.isoformat() if user.created_at else None,
        "password_exists": bool(user.password_hash),
    }


@router.put(
    "/users/{user_id}/role",
    summary="Change a user's role (admin only)",
)
async def update_user_role(
    user_id: int,
    body: dict,
    current_user: dict = Depends(get_current_user),
    _: None = Depends(require_permission("manage_users")),
    db: Session = Depends(get_db),
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    new_role = body.get("role")
    if new_role is None:
        raise HTTPException(status_code=400, detail="Role is required")
    _validate_role(new_role, db)
    user.role = new_role
    db.commit()
    realtime_bus.fire("users:changed")
    realtime_bus.fire("roles:changed")
    return {"id": user.id, "username": user.username, "role": user.role}


@router.put(
    "/users/{user_id}/permissions",
    summary="Set a user's direct permissions (admin only)",
)
async def set_user_direct_permissions(
    user_id: int,
    body: dict,
    current_user: dict = Depends(get_current_user),
    _: None = Depends(require_permission("manage_users")),
    db: Session = Depends(get_db),
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    codenames = body.get("permissions", [])
    perms = db.query(Permission).filter(Permission.codename.in_(codenames)).all()
    user.direct_permissions = perms
    db.commit()
    realtime_bus.fire("users:changed")
    realtime_bus.fire("permissions:changed")
    return {"permissions": [p.codename for p in user.direct_permissions]}


@router.delete(
    "/users/{user_id}",
    status_code=204,
    summary="Delete a user (admin only)",
)
async def delete_user(
    user_id: int,
    current_user: dict = Depends(get_current_user),
    _: None = Depends(require_permission("manage_users")),
    db: Session = Depends(get_db),
):
    if current_user.get("id") == user_id:
        raise HTTPException(status_code=400, detail="You cannot delete your own account")
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    db.delete(user)
    db.commit()
    realtime_bus.fire("users:changed")


# ============================================================
# OLT Command Endpoints
# ============================================================

@router.get("/all-commands")
def list_all_commands(
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
    _: None = Depends(require_permission("manage_olt")),
):
    commands = db.query(OLTCommand).all()
    result = []
    for c in commands:
        seq = c.command_sequence
        if isinstance(seq, str):
            try:
                import json
                seq = json.loads(seq)
            except Exception:
                pass
        result.append({
            "id": c.id,
            "olt_id": c.olt_id,
            "olt_name": c.olt.name if c.olt else None,
            "command_type": c.command_type,
            "connection_type": c.connection_type or "ssh",
            "command_sequence": seq,
            "description": c.description,
            "is_active": c.is_active,
            "created_at": c.created_at.isoformat() if c.created_at else None,
        })
    return result


@router.get("/commands/{command_id}")
def get_command(
    command_id: int,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
    _: None = Depends(require_permission("manage_olt")),
):
    cmd = db.query(OLTCommand).filter(OLTCommand.id == command_id).first()
    if not cmd:
        raise HTTPException(status_code=404, detail="Command not found")
    return {
        "id": cmd.id,
        "olt_id": cmd.olt_id,
        "command_type": cmd.command_type,
        "connection_type": cmd.connection_type or "ssh",
        "command_sequence": cmd.command_sequence,
        "description": cmd.description,
        "is_active": cmd.is_active,
    }


@router.post("/commands", status_code=201)
def create_command(
    body: dict,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
    _: None = Depends(require_permission("manage_olt")),
):
    command_type = body.get("command_type")
    olt_id = body.get("olt_id")
    if not command_type:
        raise HTTPException(status_code=400, detail="command_type is required")
    if olt_id:
        olt = db.query(OLT).filter(OLT.id == olt_id).first()
        if not olt:
            raise HTTPException(status_code=404, detail="OLT not found")
    seq = body.get("command_sequence")
    if isinstance(seq, (list, dict)):
        import json
        seq = json.dumps(seq)
    cmd = OLTCommand(
        olt_id=olt_id,
        command_type=command_type,
        connection_type=body.get("connection_type", "ssh"),
        command_sequence=seq,
        description=body.get("description"),
        is_active=body.get("is_active", True),
    )
    db.add(cmd)
    db.commit()
    db.refresh(cmd)
    return {
        "id": cmd.id,
        "olt_id": cmd.olt_id,
        "command_type": cmd.command_type,
        "connection_type": cmd.connection_type or "ssh",
        "command_sequence": cmd.command_sequence,
        "description": cmd.description,
        "is_active": cmd.is_active,
    }


@router.put("/commands/{command_id}")
def update_command(
    command_id: int,
    body: dict,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
    _: None = Depends(require_permission("manage_olt")),
):
    cmd = db.query(OLTCommand).filter(OLTCommand.id == command_id).first()
    if not cmd:
        raise HTTPException(status_code=404, detail="Command not found")
    if "command_type" in body:
        cmd.command_type = body["command_type"]
    if "connection_type" in body:
        cmd.connection_type = body["connection_type"]
    if "command_sequence" in body:
        seq = body["command_sequence"]
        if isinstance(seq, (list, dict)):
            import json
            seq = json.dumps(seq)
        cmd.command_sequence = seq
    if "description" in body:
        cmd.description = body["description"]
    if "is_active" in body:
        cmd.is_active = body["is_active"]
    if "olt_id" in body:
        cmd.olt_id = body["olt_id"]
    db.commit()
    db.refresh(cmd)
    return {
        "id": cmd.id,
        "olt_id": cmd.olt_id,
        "command_type": cmd.command_type,
        "connection_type": cmd.connection_type or "ssh",
        "command_sequence": cmd.command_sequence,
        "description": cmd.description,
        "is_active": cmd.is_active,
    }


@router.delete("/commands/{command_id}", status_code=204)
def delete_command(
    command_id: int,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
    _: None = Depends(require_permission("manage_olt")),
):
    cmd = db.query(OLTCommand).filter(OLTCommand.id == command_id).first()
    if not cmd:
        raise HTTPException(status_code=404, detail="Command not found")
    db.delete(cmd)
    db.commit()


@router.post("/commands/{command_id}/test")
def test_command(
    command_id: int,
    body: dict,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
    _: None = Depends(require_permission("manage_olt")),
):
    cmd = db.query(OLTCommand).filter(OLTCommand.id == command_id).first()
    if not cmd:
        raise HTTPException(status_code=404, detail="Command not found")
    olt_id = body.get("olt_id")
    if not olt_id:
        raise HTTPException(status_code=400, detail="olt_id is required")
    olt = db.query(OLT).filter(OLT.id == olt_id).first()
    if not olt:
        raise HTTPException(status_code=404, detail="OLT not found")
    executor = CommandExecutor(db, olt)
    try:
        result = executor.execute(cmd.command_type)
        return result
    finally:
        executor.disconnect()

