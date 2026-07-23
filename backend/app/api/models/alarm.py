from pydantic import BaseModel
from typing import List, Optional

class AlarmInfo(BaseModel):
    alarm_id: str
    alarm_name: str
    alarm_level: str
    event_time: str
    description: Optional[str] = None
