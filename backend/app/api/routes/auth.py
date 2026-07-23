import os
import shutil
from uuid import uuid4
from datetime import datetime, timezone
from pathlib import Path
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, status
from fastapi.security import HTTPBearer
from jose import JWTError, jwt
from sqlalchemy.orm import Session
from app.database import get_db
from app.db.models import User, BlacklistedToken
from app.core.auth import verify_password, get_password_hash, create_access_token, get_current_user, get_user_permissions, has_full_access, ALGORITHM
from app.core.config import settings
from app.api.models.auth import LoginRequest, TokenResponse, LogoutResponse, ProfileResponse, ProfileUpdateRequest, PasswordChangeRequest

router = APIRouter(prefix="/auth", tags=["Authentication"])
security = HTTPBearer(auto_error=False)


@router.post(
    "/login",
    response_model=TokenResponse,
    summary="Login to get JWT token",
    description="Authenticate with username and password to receive a Bearer JWT token. Use this token in the Authorize button (top-right) or via the `Authorization: Bearer <token>` header.",
)
async def login(request: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.username == request.username).first()
    if not user or not verify_password(request.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid credentials",
        )

    if user.session_token:
        if settings.AUTH_ENABLED:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="This account is already logged in elsewhere. Please logout from the other session first.",
            )
        user.session_token = None
        db.commit()

    if user.role == "admin" and settings.AUTH_ENABLED:
        existing_admin_session = db.query(User).filter(User.role == "admin", User.session_token != None, User.id != user.id).first()
        if existing_admin_session:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Another admin is already logged in. Only one admin session is allowed at a time.",
            )

    token = create_access_token({
        "sub": user.username,
        "id": user.id,
        "role": user.role,
        "display_name": user.display_name,
        "avatar_url": user.avatar_url,
    })
    user.session_token = str(uuid4())
    db.commit()
    return TokenResponse(access_token=token)


@router.post(
    "/logout",
    response_model=LogoutResponse,
    summary="Logout and revoke JWT token",
    description="Revoke the current Bearer JWT token so it can no longer be used.",
)
async def logout(
    credentials: HTTPBearer = Depends(security),
    db: Session = Depends(get_db),
):
    if credentials is None:
        if not settings.AUTH_ENABLED:
            db.query(User).update({User.session_token: None})
            db.commit()
            return LogoutResponse(message="Logged out successfully")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Not authenticated",
        )

    token = credentials.credentials
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[ALGORITHM])
        jti = payload.get("jti")
        exp = payload.get("exp")
        if jti and settings.AUTH_ENABLED:
            existing = db.query(BlacklistedToken).filter(BlacklistedToken.jti == jti).first()
            if not existing:
                blacklisted = BlacklistedToken(
                    jti=jti,
                    expires_at=datetime.fromtimestamp(exp, tz=timezone.utc) if exp else datetime.now(timezone.utc),
                )
                db.add(blacklisted)
        user = db.query(User).filter(User.username == payload.get("sub")).first()
        if user:
            user.session_token = None
        db.commit()
    except JWTError:
        if not settings.AUTH_ENABLED:
            return LogoutResponse(message="Logged out successfully")
        raise HTTPException(status_code=401, detail="Invalid token")

    return LogoutResponse(message="Logged out successfully")


@router.get(
    "/profile",
    response_model=ProfileResponse,
    summary="Get current user profile",
)
async def get_profile(
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    user = db.query(User).filter(User.id == current_user["id"]).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return ProfileResponse(
        id=user.id,
        username=user.username,
        display_name=user.display_name,
        email=user.email,
        role=user.role,
        avatar_url=user.avatar_url,
        created_at=user.created_at,
    )


@router.get(
    "/me/permissions",
    summary="Get current user's effective permissions (role-based + direct)",
)
async def get_my_permissions(
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    perms = get_user_permissions(current_user["id"], db)
    return {"permissions": sorted(perms), "full_access": has_full_access(current_user["role"], db)}


@router.put(
    "/profile",
    response_model=ProfileResponse,
    summary="Update current user profile",
)
async def update_profile(
    data: ProfileUpdateRequest,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    user = db.query(User).filter(User.id == current_user["id"]).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    if data.username is not None:
        existing = db.query(User).filter(User.username == data.username, User.id != user.id).first()
        if existing:
            raise HTTPException(status_code=400, detail="Username already taken")
        user.username = data.username
    if data.display_name is not None:
        user.display_name = data.display_name
    if data.email is not None:
        user.email = data.email
    if data.role is not None:
        if current_user.get("role") != "admin" and not has_full_access(current_user.get("role", ""), db):
            raise HTTPException(status_code=403, detail="Only admins can change role")
        user.role = data.role
    if data.avatar_url is not None:
        user.avatar_url = data.avatar_url

    db.commit()
    db.refresh(user)
    return ProfileResponse(
        id=user.id,
        username=user.username,
        display_name=user.display_name,
        email=user.email,
        role=user.role,
        avatar_url=user.avatar_url,
        created_at=user.created_at,
    )


@router.put(
    "/profile/password",
    summary="Change current user password",
)
async def change_password(
    data: PasswordChangeRequest,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    user = db.query(User).filter(User.id == current_user["id"]).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    if not verify_password(data.old_password, user.password_hash):
        raise HTTPException(status_code=400, detail="Old password is incorrect")

    user.password_hash = get_password_hash(data.new_password)
    db.commit()
    return {"message": "Password changed successfully"}


@router.post(
    "/profile/avatar",
    summary="Upload profile avatar",
)
async def upload_avatar(
    file: UploadFile = File(...),
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    user = db.query(User).filter(User.id == current_user["id"]).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    ext = Path(file.filename).suffix if file.filename else ".png"
    filename = f"avatar_{uuid4().hex}{ext}"
    upload_dir = Path(__file__).resolve().parent.parent.parent.parent / "uploads" / "avatars"
    upload_dir.mkdir(parents=True, exist_ok=True)
    filepath = upload_dir / filename

    with open(filepath, "wb") as f:
        shutil.copyfileobj(file.file, f)

    user.avatar_url = f"/uploads/avatars/{filename}"
    db.commit()
    db.refresh(user)
    return {"avatar_url": user.avatar_url}
