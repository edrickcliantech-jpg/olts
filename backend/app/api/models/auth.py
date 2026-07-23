from datetime import datetime
from pydantic import BaseModel


class LoginRequest(BaseModel):
    username: str
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"


class LogoutResponse(BaseModel):
    message: str
    success: bool = True


class ProfileResponse(BaseModel):
    id: int
    username: str
    display_name: str | None
    email: str | None
    role: str
    avatar_url: str | None
    created_at: datetime | None


class ProfileUpdateRequest(BaseModel):
    display_name: str | None = None
    email: str | None = None
    username: str | None = None
    role: str | None = None
    avatar_url: str | None = None


class PasswordChangeRequest(BaseModel):
    old_password: str
    new_password: str
