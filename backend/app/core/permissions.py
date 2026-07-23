from app.db.models import Permission


def get_permission_groups(db_connection) -> list[str]:
    groups: set[str] = set()
    for p in db_connection.query(Permission.group).distinct().all():
        if p.group:
            groups.add(p.group)
    return sorted(groups)
