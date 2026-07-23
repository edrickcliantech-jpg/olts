from contextlib import asynccontextmanager
from pathlib import Path
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.openapi.utils import get_openapi
from fastapi.staticfiles import StaticFiles
from app.api.routes import olt, onu, alarms, auth, terminal, cli, admin, roles, updates, dba_profiles
from sqlalchemy import inspect, text
from app.database import engine, SessionLocal, Base
from app.db.models import Role, Permission, ScannedFeature
from app.core.config import settings


def init_db():
    Base.metadata.create_all(bind=engine)

    try:
        inspector = inspect(engine)
        # Migrate graph_configs if it has old schema
        if "graph_configs" in inspector.get_table_names():
            old_cols = {c["name"] for c in inspector.get_columns("graph_configs")}
            if "graph_type" in old_cols:
                with engine.connect() as conn:
                    conn.execute(text("DROP TABLE graph_configs"))
                    conn.commit()
                Base.metadata.create_all(bind=engine)

        # Migrate permissions table — add group column if missing
        if "permissions" in inspector.get_table_names():
            perm_cols = {c["name"] for c in inspector.get_columns("permissions")}
            if "group" not in perm_cols:
                with engine.begin() as conn:
                    conn.execute(text("ALTER TABLE permissions ADD COLUMN \"group\" VARCHAR"))

        # Migrate roles table — add full_access column if missing
        if "roles" in inspector.get_table_names():
            role_cols = {c["name"] for c in inspector.get_columns("roles")}
            if "full_access" not in role_cols:
                with engine.begin() as conn:
                    conn.execute(text("ALTER TABLE roles ADD COLUMN full_access BOOLEAN DEFAULT FALSE"))

        # Migrate scanned_features table — add new columns if missing
        if "scanned_features" in inspector.get_table_names():
            scanned_cols = {c["name"] for c in inspector.get_columns("scanned_features")}
            if "frontend_routes" not in scanned_cols:
                with engine.begin() as conn:
                    conn.execute(text('ALTER TABLE scanned_features ADD COLUMN frontend_routes VARCHAR'))
            if "backend_files" not in scanned_cols:
                with engine.begin() as conn:
                    conn.execute(text('ALTER TABLE scanned_features ADD COLUMN backend_files VARCHAR'))
            if "feature_type" not in scanned_cols:
                with engine.begin() as conn:
                    conn.execute(text("ALTER TABLE scanned_features ADD COLUMN feature_type VARCHAR DEFAULT 'route'"))

        # Migrate users table — add session_token column if missing
        if "users" in inspector.get_table_names():
            user_cols = {c["name"] for c in inspector.get_columns("users")}
            if "session_token" not in user_cols:
                with engine.begin() as conn:
                    conn.execute(text("ALTER TABLE users ADD COLUMN session_token VARCHAR"))

        # Create scanned_features table if missing
        if "scanned_features" not in inspector.get_table_names():
            Base.metadata.create_all(bind=engine)

        # Create all tables if missing
        Base.metadata.create_all(bind=engine)

        # Migrate olts table — ensure vendor/model/connection_type exist
        if "olts" in inspector.get_table_names():
            olts_cols = {c["name"] for c in inspector.get_columns("olts")}
            for col in ["username", "password", "model_id"]:
                if col in olts_cols:
                    with engine.begin() as conn:
                        conn.execute(text(f"ALTER TABLE olts DROP COLUMN {col}"))
            for col in ["vendor", "model"]:
                if col not in olts_cols:
                    with engine.begin() as conn:
                        conn.execute(text(f"ALTER TABLE olts ADD COLUMN {col} VARCHAR"))
            if "connection_type" not in olts_cols:
                with engine.begin() as conn:
                    conn.execute(text("ALTER TABLE olts ADD COLUMN connection_type VARCHAR(20) DEFAULT 'ssh' NOT NULL"))

        # Add unique constraint on host if missing
        if "olts" in inspector.get_table_names():
            indexes = {idx["name"] for idx in inspector.get_indexes("olts")}
            # Drop old compound constraint if exists
            if "uq_olt_host_connection_type" in indexes:
                with engine.begin() as conn:
                    conn.execute(text("DROP INDEX uq_olt_host_connection_type"))
            # Create new single-column constraint if missing
            if "uq_olt_host" not in indexes:
                with engine.begin() as conn:
                    conn.execute(text("CREATE UNIQUE INDEX uq_olt_host ON olts (host)"))

        # Migrate olt_commands table — ensure required columns exist, drop removed columns
        if "olt_commands" in inspector.get_table_names():
            cmd_cols = {c["name"] for c in inspector.get_columns("olt_commands")}
            if "olt_id" not in cmd_cols:
                with engine.begin() as conn:
                    conn.execute(text("ALTER TABLE olt_commands ADD COLUMN olt_id INTEGER REFERENCES olts(id)"))
            if "model_id" in cmd_cols:
                with engine.begin() as conn:
                    conn.execute(text("ALTER TABLE olt_commands DROP COLUMN model_id"))
            if "connection_type" not in cmd_cols:
                with engine.begin() as conn:
                    conn.execute(text("ALTER TABLE olt_commands ADD COLUMN connection_type VARCHAR(20) DEFAULT 'ssh' NOT NULL"))
            if "command_sequence" not in cmd_cols:
                with engine.begin() as conn:
                    conn.execute(text("ALTER TABLE olt_commands ADD COLUMN command_sequence TEXT"))
            if "description" not in cmd_cols:
                with engine.begin() as conn:
                    conn.execute(text("ALTER TABLE olt_commands ADD COLUMN description TEXT"))
            for col in ["command", "parse_method", "parse_pattern"]:
                if col in cmd_cols:
                    with engine.begin() as conn:
                        conn.execute(text(f"ALTER TABLE olt_commands DROP COLUMN {col}"))

        # Drop vendor/model tables if they exist
        if "olt_commands" in inspector.get_table_names():
            with engine.begin() as conn:
                conn.execute(text("DROP TABLE IF EXISTS olt_models CASCADE"))
                conn.execute(text("DROP TABLE IF EXISTS olt_vendors CASCADE"))
    except Exception as e:
        print(f"Migration error: {e}")

    db = SessionLocal()
    try:
        # Seed admin role if no roles exist (clean database)
        if not db.query(Role).first():
            admin_role = Role(name="admin", description="Full system access", is_system=True, full_access=True)
            db.add(admin_role)
            db.commit()
    finally:
        db.close()


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    yield


app = FastAPI(
    title="Smart ISP Backend MVP",
    description="API for managing OLT devices",
    version="1.0.0",
    lifespan=lifespan,
)

uploads_dir = Path(__file__).resolve().parent.parent / "uploads"
uploads_dir.mkdir(exist_ok=True)
app.mount("/uploads", StaticFiles(directory=str(uploads_dir)), name="uploads")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
    allow_headers=["*"],
)


def custom_openapi():
    if app.openapi_schema:
        return app.openapi_schema
    openapi_schema = get_openapi(
        title=app.title,
        version=app.version,
        description=app.description,
        routes=app.routes,
    )
    openapi_schema["components"]["securitySchemes"] = {
        "BearerAuth": {
            "type": "http",
            "scheme": "bearer",
            "bearerFormat": "JWT",
            "description": "JWT token from POST /auth/login. Auth is disabled by default (set AUTH_ENABLED=true in .env to enforce).",
        }
    }
    app.openapi_schema = openapi_schema
    return openapi_schema


app.openapi = custom_openapi

app.include_router(auth.router)
app.include_router(olt.router)
app.include_router(onu.router)
app.include_router(alarms.router)
app.include_router(terminal.router)
app.include_router(cli.router)
app.include_router(admin.router)
app.include_router(roles.router)
app.include_router(updates.router)
app.include_router(dba_profiles.router)


@app.get("/")
async def root():
    return {
        "message": "Welcome to Smart ISP API",
        "docs": "/docs",
        "status": "Running",
        "auth_enabled": settings.AUTH_ENABLED,
    }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8001)
