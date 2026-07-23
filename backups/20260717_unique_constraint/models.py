from sqlalchemy import Column, Integer, String, Boolean, DateTime, Text, ForeignKey, Table, UniqueConstraint
from sqlalchemy.orm import relationship
from datetime import datetime, timezone
from app.database import Base

role_permissions = Table(
    "role_permissions",
    Base.metadata,
    Column("role_id", Integer, ForeignKey("roles.id"), primary_key=True),
    Column("permission_id", Integer, ForeignKey("permissions.id"), primary_key=True),
)

user_permissions = Table(
    "user_permissions",
    Base.metadata,
    Column("user_id", Integer, ForeignKey("users.id"), primary_key=True),
    Column("permission_id", Integer, ForeignKey("permissions.id"), primary_key=True),
)


class Role(Base):
    __tablename__ = "roles"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, unique=True, nullable=False)
    description = Column(String, nullable=True)
    is_system = Column(Boolean, default=False)
    full_access = Column(Boolean, default=False)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    permissions = relationship("Permission", secondary=role_permissions, back_populates="roles")


class Permission(Base):
    __tablename__ = "permissions"

    id = Column(Integer, primary_key=True, index=True)
    codename = Column(String, unique=True, nullable=False)
    description = Column(String, nullable=True)
    group = Column(String, nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    roles = relationship("Role", secondary=role_permissions, back_populates="permissions")


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, unique=True, index=True, nullable=False)
    password_hash = Column(String, nullable=False)
    display_name = Column(String, nullable=True)
    email = Column(String, nullable=True)
    role = Column(String, default="admin")
    avatar_url = Column(String, nullable=True)
    session_token = Column(String, nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    direct_permissions = relationship("Permission", secondary=user_permissions, backref="users_with_permission")


class BlacklistedToken(Base):
    __tablename__ = "blacklisted_tokens"

    id = Column(Integer, primary_key=True, index=True)
    jti = Column(String, unique=True, index=True, nullable=False)
    expires_at = Column(DateTime, nullable=False)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))


class OLT(Base):
    __tablename__ = "olts"
    __table_args__ = (
        UniqueConstraint("host", "connection_type", name="uq_olt_host_connection_type"),
    )

    id = Column(Integer, primary_key=True, index=True)
    host = Column(String, nullable=False)
    port = Column(Integer, default=22)
    name = Column(String, nullable=True)
    location = Column(String, nullable=True)
    vendor = Column(String, nullable=True)
    model = Column(String, nullable=True)
    connection_type = Column(String, default="ssh")

    commands = relationship("OLTCommand", back_populates="olt")


class GraphConfig(Base):
    __tablename__ = "graph_configs"

    id = Column(Integer, primary_key=True, index=True)
    olt_id = Column(Integer, nullable=False, index=True)
    label = Column(String, nullable=False)
    command = Column(String, nullable=False)
    regex = Column(String, nullable=False)
    position = Column(Integer, default=0)
    enabled = Column(Boolean, default=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))


class CommandLog(Base):
    __tablename__ = "command_logs"

    id = Column(Integer, primary_key=True, index=True)
    session_id = Column(String, nullable=True, index=True)
    olt_id = Column(Integer, nullable=True)
    olt_name = Column(String, nullable=True)
    olt_host = Column(String, nullable=True)
    command = Column(String, nullable=False)
    output = Column(Text, nullable=True)
    status = Column(String, default="success")
    executed_by = Column(String, nullable=True)
    executed_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))


class ScannedFeature(Base):
    __tablename__ = "scanned_features"

    id = Column(Integer, primary_key=True, index=True)
    feature_type = Column(String, nullable=False, default="route")
    codename = Column(String, nullable=False)
    description = Column(String, nullable=True)
    group = Column(String, nullable=True)
    source_file = Column(String, nullable=True)
    frontend_routes = Column(String, nullable=True)
    backend_files = Column(String, nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))


class OLTCommand(Base):
    __tablename__ = "olt_commands"

    id = Column(Integer, primary_key=True, index=True)
    olt_id = Column(Integer, ForeignKey("olts.id"), nullable=True)
    command_type = Column(String(50), nullable=False)
    connection_type = Column(String(20), nullable=False, default="ssh")
    command_sequence = Column(Text, nullable=True)
    description = Column(Text, nullable=True)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    olt = relationship("OLT", back_populates="commands")


class OLTCommandTest(Base):
    __tablename__ = "olt_command_tests"

    id = Column(Integer, primary_key=True, index=True)
    command_id = Column(Integer, ForeignKey("olt_commands.id"), nullable=False)
    olt_id = Column(Integer, ForeignKey("olts.id"), nullable=False)
    result = Column(Text, nullable=True)
    success = Column(Boolean, default=False)
    executed_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
