from datetime import datetime
from pydantic import BaseModel
from typing import Optional, List

class OLTRecordResponse(BaseModel):
    id: int
    host: str
    port: int
    name: str | None
    location: str | None
    vendor: str | None = None
    model: str | None = None
    connection_type: str = "ssh"


class OLTCreate(BaseModel):
    host: str
    port: int = 22
    name: str | None = None
    location: str | None = None
    vendor: str | None = None
    model: str | None = None
    connection_type: str = "ssh"


class OLTUpdate(BaseModel):
    host: str | None = None
    port: str | None = None
    name: str | None = None
    location: str | None = None
    vendor: str | None = None
    model: str | None = None
    connection_type: str | None = None

class OLTInfo(BaseModel):
    version: Optional[str] = None
    patch: Optional[str] = None
    product: Optional[str] = None
    uptime: Optional[str] = None

class BoardInfo(BaseModel):
    slot: int
    name: str
    status: str

class CPUInfo(BaseModel):
    current: Optional[int] = None
    m1: Optional[int] = None
    m5: Optional[int] = None

class MemoryInfo(BaseModel):
    usage: Optional[int] = None

class TemperatureInfo(BaseModel):
    celsius: Optional[int] = None

class OLTHealth(BaseModel):
    cpu: CPUInfo
    memory: MemoryInfo
    temperature: TemperatureInfo

class CommandLogResponse(BaseModel):
    id: int
    session_id: str | None = None
    olt_id: int | None = None
    olt_name: str | None = None
    olt_host: str | None = None
    command: str
    output: str | None = None
    status: str
    executed_by: str | None = None
    executed_at: datetime


class GraphConfigResponse(BaseModel):
    id: int
    olt_id: int
    label: str
    command: str
    regex: str
    position: int
    enabled: bool


class GraphConfigCreate(BaseModel):
    olt_id: int
    label: str
    command: str
    regex: str


class GraphConfigUpdate(BaseModel):
    label: str | None = None
    command: str | None = None
    regex: str | None = None


class GraphValueResponse(BaseModel):
    config_id: int
    value: float | None
    raw_output: str | None
