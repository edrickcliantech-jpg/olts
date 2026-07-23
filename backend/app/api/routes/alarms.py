from fastapi import APIRouter, Depends, HTTPException, Query
from typing import List, Optional
from sqlalchemy.orm import Session
from app.database import get_db
from app.db.models import OLT
from app.services.olt_service import alarm_service
from app.api.models.alarm import AlarmInfo
from app.core.auth import get_current_user, require_permission

router = APIRouter(prefix="/alarms", tags=["Alarms"])


@router.get("/", response_model=List[AlarmInfo], summary="Get active alarms")
async def get_active_alarms(
    current_user: dict = Depends(get_current_user),
    _: None = Depends(require_permission("view_alarms")),
    db: Session = Depends(get_db),
    olt_id: Optional[int] = Query(None, description="OLT ID (defaults to first OLT)"),
):
    olt = None
    if olt_id:
        olt = db.query(OLT).filter(OLT.id == olt_id).first()
    else:
        olt = db.query(OLT).first()
    try:
        return alarm_service.get_active_alarms(olt=olt)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
