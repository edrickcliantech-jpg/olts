from pydantic import BaseModel
from typing import List, Optional

class ONUSignal(BaseModel):
    rx_power: Optional[float] = None
    tx_power: Optional[float] = None

class ONUInfo(BaseModel):
    fsp: str
    id: int
    state: str
    config_state: str

class ONUTraffic(BaseModel):
    rx_packets: Optional[int] = None
    rx_bytes: Optional[int] = None
    tx_packets: Optional[int] = None
    tx_bytes: Optional[int] = None

class ONUPortInfo(BaseModel):
    port_id: str
    port_type: str
    admin_state: str
    oper_state: Optional[str] = None
    speed: Optional[str] = None

class ONUDetail(BaseModel):
    sn: Optional[str] = None
    description: Optional[str] = None
    software_version: Optional[str] = None
    state: Optional[str] = None
