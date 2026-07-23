import sys
import os

BACKEND_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "backend")
sys.path.insert(0, os.path.abspath(BACKEND_DIR))

from app.database import SessionLocal
from app.db.models import User, Role, Permission, user_permissions
from app.core.auth import get_password_hash


def clean():
    db = SessionLocal()
    try:
        count = db.query(User).count()
        db.execute(user_permissions.delete())
        db.query(User).delete()
        db.commit()
        print(f"Cleaned {count} user(s) from the database.")
    finally:
        db.close()


def create_admin():
    import getpass

    print("=== Create Admin Account ===")
    username = input("Email / Username: ").strip()
    if not username:
        print("Username cannot be empty.")
        return

    password = getpass.getpass("Password: ")
    if not password:
        print("Password cannot be empty.")
        return

    confirm = getpass.getpass("Confirm password: ")
    if password != confirm:
        print("Passwords do not match.")
        return

    display = input("Display name (optional): ").strip() or None

    db = SessionLocal()
    try:
        role = db.query(Role).filter(Role.name == "admin").first()
        if not role:
            print("Admin role not found. Start the backend first so it can seed the admin role.")
            return

        existing = db.query(User).filter(User.username == username).first()
        if existing:
            print(f"User '{username}' already exists.")
            return

        user = User(
            username=username,
            password_hash=get_password_hash(password),
            display_name=display,
            email=username,
            role="admin",
        )
        db.add(user)
        db.commit()
        print(f"\nAdmin account created: {username}")
    finally:
        db.close()


def menu():
    print()
    print("=== Smart ISP - Bootstrap Tool ===")
    print("  1 - Create admin account")
    print("  2 - Clean all accounts")
    print("  3 - Clean then create admin")
    print("  0 - Exit")
    print()

    choice = input("Select an option: ").strip()

    if choice == "1":
        create_admin()
    elif choice == "2":
        confirm = input("Delete ALL users? This cannot be undone. (y/N): ").strip().lower()
        if confirm == "y":
            clean()
        else:
            print("Cancelled.")
    elif choice == "3":
        clean()
        create_admin()
    elif choice == "0":
        print("Exiting.")
    else:
        print("Invalid option.")


if __name__ == "__main__":
    menu()
