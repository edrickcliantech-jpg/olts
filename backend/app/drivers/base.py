from abc import ABC, abstractmethod
from typing import List, Dict, Any

class AbstractOLTDriver(ABC):
    @abstractmethod
    def get_system_info(self) -> Dict[str, Any]:
        pass

    @abstractmethod
    def get_boards(self) -> List[Dict[str, Any]]:
        pass

    @abstractmethod
    def get_onus_on_port(self, frame: int, slot: int, port: int) -> List[Dict[str, Any]]:
        pass

    @abstractmethod
    def get_onu_signal(self, frame: int, slot: int, port: int, onu_id: int) -> Dict[str, Any]:
        pass

    @abstractmethod
    def get_autofind_onus(self) -> List[Dict[str, Any]]:
        pass

    @abstractmethod
    def get_system_health(self) -> Dict[str, Any]:
        pass

    @abstractmethod
    def get_active_alarms(self) -> List[Dict[str, Any]]:
        pass

    @abstractmethod
    def reboot(self) -> Dict[str, Any]:
        pass

    @abstractmethod
    def get_onu_traffic(self, frame: int, slot: int, port: int, onu_id: int) -> Dict[str, Any]:
        pass

    @abstractmethod
    def get_onu_ports(self, frame: int, slot: int, port: int, onu_id: int) -> List[Dict[str, Any]]:
        pass

    @abstractmethod
    def get_onu_detail(self, frame: int, slot: int, port: int, onu_id: int) -> Dict[str, Any]:
        pass

    @abstractmethod
    def execute_raw(self, command: str) -> str:
        pass
