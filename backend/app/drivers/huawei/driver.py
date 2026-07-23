from typing import List, Dict, Any
from app.drivers.base import AbstractOLTDriver
from app.drivers.huawei.parsers import HuaweiParser
from app.core.ssh_manager import ssh_manager

class HuaweiOLTDriver(AbstractOLTDriver):
    def __init__(self, host: str, port: int, username: str, password: str):
        self.host = host
        self.port = port
        self.username = username
        self.password = password

    def _exec(self, command: str) -> str:
        return ssh_manager.execute_command(self.host, self.port, self.username, self.password, command)

    def get_system_info(self) -> Dict[str, Any]:
        return HuaweiParser.parse_system_info(self._exec("display version"))

    def get_boards(self) -> List[Dict[str, Any]]:
        return HuaweiParser.parse_boards(self._exec("display board 0"))

    def get_onus_on_port(self, frame: int, slot: int, port: int) -> List[Dict[str, Any]]:
        return HuaweiParser.parse_onus(self._exec(f"display ont info {frame} {slot} {port} all"))

    def get_onu_signal(self, frame: int, slot: int, port: int, onu_id: int) -> Dict[str, Any]:
        return HuaweiParser.parse_onu_signal(self._exec(f"display ont optical-info {frame}/{slot} {port} {onu_id}"))

    def get_autofind_onus(self) -> List[Dict[str, Any]]:
        return HuaweiParser.parse_autofind_onus(self._exec("display ont autofind all"))

    def get_system_health(self) -> Dict[str, Any]:
        return {
            "cpu": HuaweiParser.parse_cpu(self._exec("display cpu 0/6")),
            "memory": HuaweiParser.parse_memory(self._exec("display mem 0/6")),
            "temperature": HuaweiParser.parse_temperature(self._exec("display temperature 0/6"))
        }

    def get_active_alarms(self) -> List[Dict[str, Any]]:
        return HuaweiParser.parse_alarms(self._exec("display alarm active all"))

    def reboot(self) -> Dict[str, Any]:
        output = ssh_manager.execute_reboot(self.host, self.port, self.username, self.password)
        return {"status": "reboot_command_sent", "output": output}

    def get_onu_traffic(self, frame: int, slot: int, port: int, onu_id: int) -> Dict[str, Any]:
        return HuaweiParser.parse_onu_traffic(self._exec(f"display ont statistics performance {frame}/{slot} {port} {onu_id} current-15minutes"))

    def get_onu_ports(self, frame: int, slot: int, port: int, onu_id: int) -> List[Dict[str, Any]]:
        return HuaweiParser.parse_onu_ports(self._exec(f"display ont port attribute {frame}/{slot} {port} {onu_id}"))

    def get_onu_detail(self, frame: int, slot: int, port: int, onu_id: int) -> Dict[str, Any]:
        return HuaweiParser.parse_onu_detail(self._exec(f"display ont info {frame} {slot} {port} {onu_id}"))

    def execute_raw(self, command: str) -> str:
        return self._exec(command)
