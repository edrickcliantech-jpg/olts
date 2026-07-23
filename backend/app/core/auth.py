from uuid import uuid4
from datetime import datetime, timezone, timedelta
from typing import Annotated
from jose import JWTError, jwt
import bcrypt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer
from sqlalchemy.orm import Session
from app.database import get_db
from app.db.models import User, Role, Permission, BlacklistedToken
from app.core.config import settings

ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24

security = HTTPBearer(auto_error=False)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    return bcrypt.checkpw(
        plain_password.encode("utf-8"),
        hashed_password.encode("utf-8"),
    )


def get_password_hash(password: str) -> str:
    return bcrypt.hashpw(
        password.encode("utf-8"),
        bcrypt.gensalt(),
    ).decode("utf-8")


def create_access_token(data: dict) -> str:
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire, "jti": str(uuid4())})
    return jwt.encode(to_encode, settings.SECRET_KEY, algorithm=ALGORITHM)


async def get_current_user(
    credentials: HTTPBearer = Depends(security),
    db: Session = Depends(get_db),
):
    if not settings.AUTH_ENABLED:
        if credentials is None:
            user = db.query(User).first()
            if user:
                return {"id": user.id, "username": user.username, "role": user.role, "avatar_url": user.avatar_url}
            return {"id": 0, "username": "dev", "role": "admin", "avatar_url": None}
        token = credentials.credentials
    else:
        if credentials is None:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Not authenticated",
                headers={"WWW-Authenticate": "Bearer"},
            )
        token = credentials.credentials

    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[ALGORITHM])
        username = payload.get("sub")
        jti = payload.get("jti")
        if username is None:
            raise HTTPException(status_code=401, detail="Invalid token")
        if jti and db.query(BlacklistedToken).filter(BlacklistedToken.jti == jti).first():
            raise HTTPException(status_code=401, detail="Token has been revoked")
    except JWTError:
        raise HTTPException(status_code=401, detail="Invalid token")

    user = db.query(User).filter(User.username == username).first()
    if user is None:
        raise HTTPException(status_code=401, detail="User not found")
    return {"id": user.id, "username": user.username, "role": user.role, "avatar_url": user.avatar_url}


def has_full_access(current_user_role: str, db: Session) -> bool:
    role = db.query(Role).filter(Role.name == current_user_role).first()
    return bool(role and role.full_access)


def get_user_permissions(user_id: int, db: Session) -> set[str]:
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        return set()

    if has_full_access(user.role, db):
        all_perms = db.query(Permission).all()
        return {p.codename for p in all_perms}

    role_perms: set[str] = set()
    role = db.query(Role).filter(Role.name == user.role).first()
    if role:
        role_perms = {p.codename for p in role.permissions}

    direct_perms = {p.codename for p in user.direct_permissions}

    return role_perms | direct_perms


def verify_token(token: str) -> dict | None:
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[ALGORITHM])
        username = payload.get("sub")
        jti = payload.get("jti")
        if username is None:
            return None
        if jti:
            from app.database import SessionLocal
            db = SessionLocal()
            try:
                if db.query(BlacklistedToken).filter(BlacklistedToken.jti == jti).first():
                    return None
            finally:
                db.close()
        return payload
    except JWTError:
        return None


def require_permission(permission: str):
    async def _check(
        current_user: dict = Depends(get_current_user),
        db: Session = Depends(get_db),
    ):
        if has_full_access(current_user["role"], db):
            return
        user_perms = get_user_permissions(current_user["id"], db)
        if permission not in user_perms:
            raise HTTPException(
                status_code=403,
                detail=f"Missing required permission: {permission}",
            )
    return _check
