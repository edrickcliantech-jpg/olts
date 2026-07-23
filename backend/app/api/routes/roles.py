from fastapi import APIRouter, Depends, HTTPException
from typing import List
from sqlalchemy.orm import Session
from pydantic import BaseModel
from app.database import get_db
from app.db.models import Role, Permission, role_permissions, ScannedFeature
from app.core.auth import get_current_user, require_permission
from app.core.permissions import get_permission_groups
from app.core.scanner import scan_routes, scan_buttons
from app.core.events import realtime_bus
from sqlalchemy.orm import Session

class RoleCreate(BaseModel):
    name: str
    description: str | None = None
    full_access: bool = False

class RoleUpdate(BaseModel):
    name: str | None = None
    description: str | None = None
    full_access: bool | None = None

class PermissionCreate(BaseModel):
    codename: str
    description: str | None = None
    group: str | None = None

class BulkDeletePermissions(BaseModel):
    exclude_codenames: list[str]

class RoleOut(BaseModel):
    id: int
    name: str
    description: str | None
    is_system: bool
    full_access: bool
    permissions: list[str]

class PermissionOut(BaseModel):
    id: int
    codename: str
    description: str | None
    group: str | None

router = APIRouter(prefix="/admin", tags=["Roles"])

# ─── Permissions ───────────────────────────────────────────────

@router.get("/permissions", response_model=List[PermissionOut])
async def list_permissions(
    current_user: dict = Depends(get_current_user),
    _: None = Depends(require_permission("manage_roles")),
    db: Session = Depends(get_db),
):
    return db.query(Permission).all()

@router.post("/permissions", status_code=201, response_model=PermissionOut)
async def create_permission(
    body: PermissionCreate,
    current_user: dict = Depends(get_current_user),
    _: None = Depends(require_permission("manage_roles")),
    db: Session = Depends(get_db),
):
    existing = db.query(Permission).filter(Permission.codename == body.codename).first()
    if existing:
        raise HTTPException(status_code=400, detail="Permission already exists")
    perm = Permission(codename=body.codename, description=body.description, group=body.group)
    db.add(perm)
    db.commit()
    db.refresh(perm)
    realtime_bus.fire("permissions:changed")
    return perm

@router.put("/permissions/{permission_id}", response_model=PermissionOut)
async def update_permission(
    permission_id: int,
    body: PermissionCreate,
    current_user: dict = Depends(get_current_user),
    _: None = Depends(require_permission("manage_roles")),
    db: Session = Depends(get_db),
):
    perm = db.query(Permission).filter(Permission.id == permission_id).first()
    if not perm:
        raise HTTPException(status_code=404, detail="Permission not found")
    existing = db.query(Permission).filter(Permission.codename == body.codename, Permission.id != permission_id).first()
    if existing:
        raise HTTPException(status_code=400, detail="Permission codename already exists")
    perm.codename = body.codename
    if body.description is not None:
        perm.description = body.description
    if body.group is not None:
        perm.group = body.group
    db.commit()
    db.refresh(perm)
    realtime_bus.fire("permissions:changed")
    return perm

@router.delete("/permissions/{permission_id}", status_code=204)
async def delete_permission(
    permission_id: int,
    current_user: dict = Depends(get_current_user),
    _: None = Depends(require_permission("manage_roles")),
    db: Session = Depends(get_db),
):
    perm = db.query(Permission).filter(Permission.id == permission_id).first()
    if not perm:
        raise HTTPException(status_code=404, detail="Permission not found")
    db.delete(perm)
    db.commit()
    realtime_bus.fire("permissions:changed")


@router.post("/permissions/bulk-delete")
async def bulk_delete_permissions(
    body: BulkDeletePermissions,
    current_user: dict = Depends(get_current_user),
    _: None = Depends(require_permission("manage_roles")),
    db: Session = Depends(get_db),
):
    result = db.query(Permission).filter(~Permission.codename.in_(body.exclude_codenames)).delete(synchronize_session=False)
    db.commit()
    realtime_bus.fire("permissions:changed")
    return {"deleted": result}


@router.get("/permissions-with-status")
async def list_permissions_with_status(
    current_user: dict = Depends(get_current_user),
    _: None = Depends(require_permission("manage_roles")),
    db: Session = Depends(get_db),
):
    scanned = {f.codename: f.feature_type for f in db.query(ScannedFeature).all()}
    permissions = db.query(Permission).all()
    result = []
    for p in permissions:
        result.append({
            "id": p.id,
            "codename": p.codename,
            "description": p.description,
            "group": p.group,
            "is_stale": p.codename not in scanned,
            "feature_type": scanned.get(p.codename),
        })
    return result

@router.get("/permission-groups")
async def list_permission_groups(
    current_user: dict = Depends(get_current_user),
    _: None = Depends(require_permission("manage_roles")),
    db: Session = Depends(get_db),
):
    return get_permission_groups(db)


@router.post("/scan/routes")
async def scan_routes_endpoint(
    current_user: dict = Depends(get_current_user),
    _: None = Depends(require_permission("manage_roles")),
    db: Session = Depends(get_db),
):
    try:
        discovered = scan_routes()
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Route scanner failed: {exc}")

    try:
        db.query(ScannedFeature).filter(ScannedFeature.feature_type == "route").delete()
        db.commit()
        for item in discovered:
            feature = ScannedFeature(
                feature_type="route",
                codename=item["codename"],
                description=item["description"],
                group=item["group"],
                frontend_routes=",".join(item.get("frontend_routes", [])),
                backend_files=",".join(item.get("backend_files", [])),
            )
            db.add(feature)
        db.commit()
    except Exception as exc:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Database error: {exc}")
    realtime_bus.fire("scanned_features:changed")
    return {"message": f"Scanned {len(discovered)} routes", "count": len(discovered)}


@router.post("/scan/buttons")
async def scan_buttons_endpoint(
    current_user: dict = Depends(get_current_user),
    _: None = Depends(require_permission("manage_roles")),
    db: Session = Depends(get_db),
):
    try:
        discovered = scan_buttons()
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Button scanner failed: {exc}")

    try:
        db.query(ScannedFeature).filter(ScannedFeature.feature_type == "button").delete()
        db.commit()
        for item in discovered:
            feature = ScannedFeature(
                feature_type="button",
                codename=item["codename"],
                description=item["description"],
                group=item["group"],
                frontend_routes=",".join(item.get("frontend_routes", [])),
                backend_files=",".join(item.get("backend_files", [])),
            )
            db.add(feature)
        db.commit()
    except Exception as exc:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Database error: {exc}")
    realtime_bus.fire("scanned_features:changed")
    return {"message": f"Scanned {len(discovered)} buttons", "count": len(discovered)}


@router.get("/scanned-features")
async def get_scanned_features(
    current_user: dict = Depends(get_current_user),
    _: None = Depends(require_permission("manage_roles")),
    db: Session = Depends(get_db),
):
    features = db.query(ScannedFeature).order_by(ScannedFeature.group, ScannedFeature.codename).all()
    return [
        {
            "id": f.id,
            "type": f.feature_type,
            "codename": f.codename,
            "description": f.description,
            "group": f.group,
            "frontend_routes": f.frontend_routes.split(",") if f.frontend_routes else [],
            "backend_files": f.backend_files.split(",") if f.backend_files else [],
        }
        for f in features
    ]

# ─── Roles ─────────────────────────────────────────────────────

@router.get("/roles", response_model=List[RoleOut])
async def list_roles(
    current_user: dict = Depends(get_current_user),
    _: None = Depends(require_permission("manage_roles")),
    db: Session = Depends(get_db),
):
    roles = db.query(Role).all()
    result = []
    for r in roles:
        result.append({
            "id": r.id,
            "name": r.name,
            "description": r.description,
            "is_system": r.is_system,
            "full_access": r.full_access,
            "permissions": [p.codename for p in r.permissions],
        })
    return result

@router.post("/roles", status_code=201, response_model=RoleOut)
async def create_role(
    body: RoleCreate,
    current_user: dict = Depends(get_current_user),
    _: None = Depends(require_permission("manage_roles")),
    db: Session = Depends(get_db),
):
    existing = db.query(Role).filter(Role.name == body.name).first()
    if existing:
        raise HTTPException(status_code=400, detail="Role already exists")
    role = Role(name=body.name, description=body.description, full_access=body.full_access)
    db.add(role)
    db.commit()
    db.refresh(role)
    realtime_bus.fire("roles:changed")
    return {
        "id": role.id,
        "name": role.name,
        "description": role.description,
        "is_system": role.is_system,
        "full_access": role.full_access,
        "permissions": [],
    }

@router.put("/roles/{role_id}", response_model=RoleOut)
async def update_role(
    role_id: int,
    body: RoleUpdate,
    current_user: dict = Depends(get_current_user),
    _: None = Depends(require_permission("manage_roles")),
    db: Session = Depends(get_db),
):
    role = db.query(Role).filter(Role.id == role_id).first()
    if not role:
        raise HTTPException(status_code=404, detail="Role not found")
    if role.is_system:
        if body.name is not None and body.name != role.name:
            raise HTTPException(status_code=400, detail="Cannot rename system roles")
        body.name = None
    if body.name is not None:
        existing = db.query(Role).filter(Role.name == body.name, Role.id != role_id).first()
        if existing:
            raise HTTPException(status_code=400, detail="Role name already taken")
        role.name = body.name
    if body.description is not None:
        role.description = body.description
    if body.full_access is not None:
        role.full_access = body.full_access
    db.commit()
    db.refresh(role)
    return {
        "id": role.id,
        "name": role.name,
        "description": role.description,
        "is_system": role.is_system,
        "full_access": role.full_access,
        "permissions": [p.codename for p in role.permissions],
    }

@router.delete("/roles/{role_id}", status_code=204)
async def delete_role(
    role_id: int,
    current_user: dict = Depends(get_current_user),
    _: None = Depends(require_permission("manage_roles")),
    db: Session = Depends(get_db),
):
    role = db.query(Role).filter(Role.id == role_id).first()
    if not role:
        raise HTTPException(status_code=404, detail="Role not found")
    if role.is_system:
        raise HTTPException(status_code=400, detail="Cannot delete system roles")
    db.delete(role)
    db.commit()
    realtime_bus.fire("roles:changed")

# ─── Role-Permission assignments ───────────────────────────────

@router.put("/roles/{role_id}/permissions", response_model=RoleOut)
async def set_role_permissions(
    role_id: int,
    body: dict,
    current_user: dict = Depends(get_current_user),
    _: None = Depends(require_permission("manage_roles")),
    db: Session = Depends(get_db),
):
    role = db.query(Role).filter(Role.id == role_id).first()
    if not role:
        raise HTTPException(status_code=404, detail="Role not found")
    if role.is_system:
        raise HTTPException(status_code=400, detail="Cannot modify system role permissions")
    permission_codenames = body.get("permissions", [])
    perms = db.query(Permission).filter(Permission.codename.in_(permission_codenames)).all()
    role.permissions = perms
    db.commit()
    db.refresh(role)
    realtime_bus.fire("roles:changed")
    realtime_bus.fire("permissions:changed")
    return {
        "id": role.id,
        "name": role.name,
        "description": role.description,
        "is_system": role.is_system,
        "full_access": role.full_access,
        "permissions": [p.codename for p in role.permissions],
    }
