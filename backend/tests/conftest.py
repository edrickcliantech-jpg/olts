import os
from pathlib import Path
os.environ["DATABASE_URL"] = f"sqlite:///{Path(__file__).resolve().parent.parent / 'test_smart_isp.db'}"

import bcrypt
from app.database import engine, Base, SessionLocal
from app.db.models import User, OLT
from app.main import init_db

init_db()

db = SessionLocal()
try:
    if not db.query(OLT).first():
        olt = OLT(
            host="192.168.80.88",
            port=22,
            username="root",
            password="Admin@1234",
            name="Test OLT",
        )
        db.add(olt)
        db.commit()
        db.refresh(olt)

    if not db.query(User).first():
        admin = User(
            username="admin@smartolt.com",
            password_hash=bcrypt.hashpw(b"admin123", bcrypt.gensalt()).decode("utf-8"),
            role="admin",
        )
        db.add(admin)
        db.commit()
finally:
    db.close()


def pytest_unconfigure(config):
    from app.database import engine
    engine.dispose()
    db_path = Path(__file__).resolve().parent.parent / "test_smart_isp.db"
    if db_path.exists():
        try:
            db_path.unlink()
        except PermissionError:
            pass
