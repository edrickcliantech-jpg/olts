import re
from pathlib import Path
import os


PROJECT_ROOT = Path(__file__).resolve().parent.parent.parent.parent


PERMISSION_GROUP_HINTS = {
    "dashboard": "Dashboard",
    "subscriber": "Subscribers",
    "billing": "Billing",
    "olt": "OLT",
    "graph": "Graphs",
    "event": "Events",
    "diagnostic": "Diagnostics",
    "report": "Reports",
    "setting": "Settings",
    "user": "Settings",
    "role": "Settings",
    "cli": "CLI",
    "auth": "Authentication",
    "alarm": "Alarms",
    "terminal": "Terminal",
    "command": "CLI",
    "admin": "Administration",
}


def _infer_group(codename: str) -> str:
    lower = codename.lower()
    for hint, group in PERMISSION_GROUP_HINTS.items():
        if hint in lower:
            return group
    return "System"


_NAV_ITEM_PATTERN = re.compile(
    r'\{\s*label:\s*"([^"]+)"\s*,\s*href:\s*"([^"]+)"\s*,.*?\bpermission:\s*"(\w+)"',
    re.DOTALL,
)

_BACKEND_REQUIRE_PATTERN = re.compile(
    r'require_permission\(\s*["\'](\w+)["\']\s*\)'
)

_BUTTON_PERMISSION_PATTERNS = [
    re.compile(r'permissions\.includes\(\s*["\'](\w+)["\']\s*\)'),
    re.compile(r'permissions\.indexOf\(\s*["\'](\w+)["\']\s*\)'),
    re.compile(r'canAccess\(\s*["\'](\w+)["\']\s*\)'),
    re.compile(r'has_permission\(\s*["\'](\w+)["\']\s*\)'),
    re.compile(r'require_permission\(\s*["\'](\w+)["\']\s*\)'),
    re.compile(r'check_permission\(\s*["\'](\w+)["\']\s*\)'),
    re.compile(r'permission\s*[=:]\s*["\'](\w+)["\']'),
    re.compile(r'permissions\s*[=:]\s*\[[^\]]*["\'](\w+)["\']'),
]

_EXCLUDE_DIRS = {"node_modules", "__pycache__", ".next", ".git", "uploads", "dist", "build"}
_EXCLUDE_EXTENSIONS = {".pyc", ".pyo", ".map", ".woff", ".woff2", ".ttf", ".eot", ".svg", ".ico", ".png", ".jpg", ".jpeg", ".gif", ".webp", ".db"}


def _read_frontend_navigation() -> list[dict]:
    nav_file = PROJECT_ROOT / "frontend" / "src" / "constants" / "navigation.ts"
    if not nav_file.exists():
        return []

    text = nav_file.read_text(encoding="utf-8", errors="ignore")
    results: list[dict] = []

    for match in _NAV_ITEM_PATTERN.finditer(text):
        label = match.group(1)
        href = match.group(2)
        permission = match.group(3)

        if permission in ("string", "any", "all", "none", "null", "undefined"):
            continue

        group = _infer_group(permission)
        results.append({
            "feature_type": "route",
            "codename": permission,
            "label": f"{label} ({href})",
            "description": f"Route: {label} -> {href}",
            "group": group,
            "frontend_routes": [f"{label}|||{href}"],
            "backend_files": [],
        })

    return results


def _scan_backend_routes() -> list[dict]:
    routes_dir = PROJECT_ROOT / "backend" / "app" / "api" / "routes"
    results: list[dict] = []
    seen = set()

    if not routes_dir.exists():
        return results

    for root, dirs, files in os.walk(routes_dir):
        dirs[:] = [d for d in dirs if d != "__pycache__"]
        for filename in files:
            if not filename.endswith(".py") or filename == "__init__.py":
                continue
            file_path = Path(root) / filename
            try:
                text = file_path.read_text(encoding="utf-8", errors="ignore")
            except Exception:
                continue

            relative_path = str(file_path.relative_to(PROJECT_ROOT))

            for match in _BACKEND_REQUIRE_PATTERN.finditer(text):
                permission = match.group(1)
                if permission in ("string", "any", "all", "none", "null", "undefined"):
                    continue

                key = f"{relative_path}::{permission}"
                if key in seen:
                    continue
                seen.add(key)

                group = _infer_group(permission)
                results.append({
                    "feature_type": "backend",
                    "codename": permission,
                    "label": f"{permission} in {relative_path}",
                    "description": f"Backend guard: {permission} in {relative_path}",
                    "group": group,
                    "frontend_routes": [],
                    "backend_files": [relative_path],
                })

    return results


def _scan_buttons() -> list[dict]:
    frontend_dir = PROJECT_ROOT / "frontend"
    results: list[dict] = []
    seen = set()

    if not frontend_dir.exists():
        return results

    for root, dirs, files in os.walk(frontend_dir):
        dirs[:] = [d for d in dirs if d not in _EXCLUDE_DIRS]
        for filename in files:
            if Path(filename).suffix.lower() in _EXCLUDE_EXTENSIONS:
                continue
            file_path = Path(root) / filename
            try:
                text = file_path.read_text(encoding="utf-8", errors="ignore")
            except Exception:
                continue

            relative_path = str(file_path.relative_to(PROJECT_ROOT))

            for pattern in _BUTTON_PERMISSION_PATTERNS:
                for match in pattern.finditer(text):
                    permission = match.group(1)
                    if not permission or len(permission) > 100:
                        continue
                    if permission in ("string", "any", "all", "none", "null", "undefined"):
                        continue

                    key = f"{relative_path}::{permission}"
                    if key in seen:
                        continue
                    seen.add(key)

                    group = _infer_group(permission)
                    results.append({
                        "feature_type": "button",
                        "codename": permission,
                        "label": f"{permission} in {relative_path}",
                        "description": f"Button check: {permission} in {relative_path}",
                        "group": group,
                        "frontend_routes": [],
                        "backend_files": [relative_path],
                    })

    return results


def scan_routes() -> list[dict]:
    results = _read_frontend_navigation()
    backend = _scan_backend_routes()

    merged: dict[str, dict] = {}
    for item in results:
        if item["codename"] in merged:
            merged[item["codename"]]["frontend_routes"].extend(
                [f for f in item["frontend_routes"] if f not in merged[item["codename"]]["frontend_routes"]]
            )
        else:
            merged[item["codename"]] = item

    for item in backend:
        if item["codename"] not in merged:
            merged[item["codename"]] = item
        else:
            merged[item["codename"]]["backend_files"].extend(
                [f for f in item["backend_files"] if f not in merged[item["codename"]]["backend_files"]]
            )

    final = []
    for data in merged.values():
        data["frontend_routes"].sort()
        data["backend_files"].sort()
        data["description"] = f"{len(data['frontend_routes']) + len(data['backend_files'])} references"
        final.append(data)

    final.sort(key=lambda x: (x["group"], x["codename"]))
    return final


def scan_buttons() -> list[dict]:
    results = _scan_buttons()
    for data in results:
        data["backend_files"].sort()
    results.sort(key=lambda x: (x["group"], x["codename"]))
    return results
