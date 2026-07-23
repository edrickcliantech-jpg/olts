import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.core.ssh_manager import ssh_manager

client = TestClient(app)

# Mock Data for SSH outputs
MOCK_VERSION = """
  VERSION : MA5600V800R018C00
  PATCH   : SPH209
  PRODUCT : MA5683T
  Uptime is 10 days
"""

MOCK_BOARDS = """
SlotID  BoardName  Status
0       H805GPFD   Normal
6       H802SCUN   Active_normal
"""

MOCK_CPU = "CPU usage: 10%  1-minute CPU usage: 11%  5-minute CPU usage: 12%"
MOCK_MEM = "Memory occupancy: 60%"
MOCK_TEMP = "The temperature of the board: 35C"

MOCK_ONUS = """
0/0/0   0   active   online   normal   match
0/0/0   1   active   offline  normal   match
"""

MOCK_SIGNAL = """
  Rx Optical Power  : -19.45dBm
  Tx Optical Power  : 2.12dBm
"""

MOCK_ALARMS = """
AlarmID  AlarmName                AlarmLevel  EventTime
0x000001  Communication Failure    Critical    2023-06-17 10:00:00
"""

MOCK_TRAFFIC = """
Ont port traffic:
---------------------------------------------------------------------------
Ont 0/0/0:1
---------------------------------------------------------------------------
Receive packet total                          : 1000000 packet
Receive byte total                            : 100000000 byte
Transmit packet total                         : 500000 packet
Transmit byte total                           : 50000000 byte
"""

MOCK_PORTS = """
  % Unknown command, the error locates at '^'
"""

MOCK_ONU_DETAIL = """
Ont 0/0/0:1
---------------------------------------------------------------------------
Ont SN                                   : 48575443AABBCCDD
Description                              : Customer Unit
Software Version                         : V800R018C00
Run state                                : online
"""

@pytest.fixture
def mock_ssh(mocker):
    def side_effect(host, port, username, password, command):
        if "display version" in command: return MOCK_VERSION
        if "display board 0" in command: return MOCK_BOARDS
        if "display cpu 0/6" in command: return MOCK_CPU
        if "display mem" in command: return MOCK_MEM
        if "display temperature" in command: return MOCK_TEMP
        if "display ont statistics performance" in command: return MOCK_TRAFFIC
        if "display ont port attribute" in command: return MOCK_PORTS
        if "display ont autofind all" in command: return MOCK_ONUS
        if "display ont optical-info" in command: return MOCK_SIGNAL
        if "display ont info" in command and "all" not in command: return MOCK_ONU_DETAIL
        if "display ont info" in command: return MOCK_ONUS
        if "display alarm active all" in command: return MOCK_ALARMS
        return ""
    
    return mocker.patch.object(ssh_manager, "execute_command", side_effect=side_effect)

def test_root_endpoint():
    response = client.get("/")
    assert response.status_code == 200
    assert response.json()["status"] == "Running"

def test_olt_info(mock_ssh):
    response = client.get("/olt/info")
    assert response.status_code == 200
    data = response.json()
    assert data["version"] == "MA5600V800R018C00"
    assert data["product"] == "MA5683T"

def test_olt_boards(mock_ssh):
    response = client.get("/olt/boards")
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 2
    assert data[1]["slot"] == 6
    assert data[1]["name"] == "H802SCUN"

def test_olt_health(mock_ssh):
    response = client.get("/olt/health")
    assert response.status_code == 200
    data = response.json()
    assert data["cpu"]["current"] == 10
    assert data["cpu"]["m1"] == 11
    assert data["cpu"]["m5"] == 12
    assert data["memory"]["usage"] == 60
    assert data["temperature"]["celsius"] == 35

def test_onu_list(mock_ssh):
    response = client.get("/onu/?frame=0&slot=0&port=0")
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 2
    assert data[0]["state"] == "online"

def test_onu_signal(mock_ssh):
    response = client.get("/onu/0/signal?frame=0&slot=0&port=0")
    assert response.status_code == 200
    data = response.json()
    assert data["rx_power"] == -19.45

def test_active_alarms(mock_ssh):
    response = client.get("/alarms/")
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 1
    assert data[0]["alarm_name"] == "Communication Failure"

def test_execute_command_forbidden(mock_ssh):
    # Test security blacklist
    # We need a user who has `manage_cli` permission but is NOT in privileged_roles (admin, operator).
    # Let's override get_current_user to return a user with role "editor".
    # And create the role "editor" with "manage_cli" permission in the DB.
    from app.database import SessionLocal
    from app.db.models import User, Role, Permission
    from app.core.auth import get_current_user

    db = SessionLocal()
    try:
        editor_role = db.query(Role).filter(Role.name == "editor").first()
        if not editor_role:
            editor_role = Role(name="editor", description="Editor role")
            manage_cli_perm = db.query(Permission).filter(Permission.codename == "manage_cli").first()
            if manage_cli_perm:
                editor_role.permissions.append(manage_cli_perm)
            db.add(editor_role)
            db.commit()
            db.refresh(editor_role)

        editor_user = db.query(User).filter(User.username == "editor@smartolt.com").first()
        if not editor_user:
            editor_user = User(
                username="editor@smartolt.com",
                password_hash="mock_hash",
                role="editor"
            )
            db.add(editor_user)
            db.commit()
            db.refresh(editor_user)
    finally:
        db.close()

    # Override get_current_user
    app.dependency_overrides[get_current_user] = lambda: {
        "id": editor_user.id,
        "username": "editor@smartolt.com",
        "role": "editor",
        "avatar_url": None
    }

    try:
        response = client.post("/olt/execute?command=reboot")
        assert response.status_code == 400
        assert response.json()["detail"]["error"] == "Forbidden command"
    finally:
        del app.dependency_overrides[get_current_user]

def test_reboot_requires_confirmation():
    response = client.post("/olt/reboot")
    assert response.status_code == 400
    assert response.json()["detail"]["error"] == "Confirmation required"

def test_reboot_endpoint(mocker):
    mock_reboot = mocker.patch.object(ssh_manager, "execute_reboot", return_value="Reboot command sent; SSH session closed.")
    response = client.post("/olt/reboot?confirm=true")
    assert response.status_code == 200
    assert response.json()["status"] == "reboot_command_sent"
    mock_reboot.assert_called_once()

def test_onu_traffic(mock_ssh):
    response = client.get("/onu/1/traffic?frame=0&slot=0&port=0")
    assert response.status_code == 200
    data = response.json()
    assert data["rx_packets"] == 1000000
    assert data["tx_bytes"] == 50000000

def test_onu_ports(mock_ssh):
    response = client.get("/onu/1/ports?frame=0&slot=0&port=0")
    assert response.status_code == 200
    data = response.json()
    assert data == []  # display ont port attribute is not supported on this firmware version

def test_onu_detail(mock_ssh):
    response = client.get("/onu/1/detail?frame=0&slot=0&port=0")
    assert response.status_code == 200
    data = response.json()
    assert data["sn"] == "48575443AABBCCDD"
    assert data["state"] == "online"


def test_login_success():
    response = client.post("/auth/login", json={"username": "admin@smartolt.com", "password": "admin123"})
    assert response.status_code == 200
    data = response.json()
    assert "access_token" in data
    assert data["token_type"] == "bearer"


def test_login_invalid_credentials():
    response = client.post("/auth/login", json={"username": "admin@smartolt.com", "password": "wrong"})
    assert response.status_code == 401
    assert response.json()["detail"] == "Invalid credentials"


def test_login_nonexistent_user():
    response = client.post("/auth/login", json={"username": "nobody", "password": "x"})
    assert response.status_code == 401
    assert response.json()["detail"] == "Invalid credentials"
