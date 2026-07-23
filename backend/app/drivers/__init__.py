from typing import Dict, Type
from app.drivers.base import AbstractOLTDriver
from app.drivers.huawei.driver import HuaweiOLTDriver

_registry: Dict[str, Type[AbstractOLTDriver]] = {
    "huawei": HuaweiOLTDriver,
}


def register_driver(vendor: str, driver_cls: Type[AbstractOLTDriver]):
    _registry[vendor.lower()] = driver_cls


def get_driver(vendor: str = "huawei", host: str = "", port: int = 22, username: str = "", password: str = "") -> AbstractOLTDriver:
    cls = _registry.get(vendor.lower(), HuaweiOLTDriver)
    return cls(host=host, port=port, username=username, password=password)
