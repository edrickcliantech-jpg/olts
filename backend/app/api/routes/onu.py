from fastapi import APIRouter, Depends, HTTPException, Query
from typing import List, Optional
from sqlalchemy.orm import Session
from app.database import get_db
from app.db.models import OLT
from app.services.olt_service import onu_service
from app.api.models.onu import ONUInfo, ONUSignal, ONUTraffic, ONUPortInfo, ONUDetail
from app.core.auth import get_current_user, require_permission

router = APIRouter(prefix="/onu", tags=["ONU"])


def _get_olt(db: Session, olt_id: Optional[int] = None) -> Optional[OLT]:
    if olt_id:
        return db.query(OLT).filter(OLT.id == olt_id).first()
    return db.query(OLT).first()


@router.get("/", response_model=List[ONUInfo], summary="List ONUs on a port")
async def get_onus(
    current_user: dict = Depends(get_current_user),
    _: None = Depends(require_permission("view_subscribers")),
    db: Session = Depends(get_db),
    olt_id: Optional[int] = Query(None, description="OLT ID (defaults to first OLT)"),
    frame: int = Query(0), slot: int = Query(0), port: int = Query(0),
):
    try:
        return onu_service.get_onus(frame, slot, port, olt=_get_olt(db, olt_id))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/autofind", response_model=List[ONUInfo], summary="List auto-found ONUs")
async def get_autofind(
    current_user: dict = Depends(get_current_user),
    _: None = Depends(require_permission("view_subscribers")),
    db: Session = Depends(get_db),
    olt_id: Optional[int] = Query(None, description="OLT ID (defaults to first OLT)"),
):
    try:
        return onu_service.get_autofind(olt=_get_olt(db, olt_id))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/{onu_id}/signal", response_model=ONUSignal, summary="Get ONU optical signal")
async def get_signal(
    current_user: dict = Depends(get_current_user),
    _: None = Depends(require_permission("view_subscribers")),
    db: Session = Depends(get_db),
    olt_id: Optional[int] = Query(None, description="OLT ID (defaults to first OLT)"),
    onu_id: int = None, frame: int = Query(0), slot: int = Query(0), port: int = Query(0),
):
    try:
        return onu_service.get_signal(frame, slot, port, onu_id, olt=_get_olt(db, olt_id))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/{onu_id}/traffic", response_model=ONUTraffic, summary="Get ONU traffic stats")
async def get_traffic(
    current_user: dict = Depends(get_current_user),
    _: None = Depends(require_permission("view_subscribers")),
    db: Session = Depends(get_db),
    olt_id: Optional[int] = Query(None, description="OLT ID (defaults to first OLT)"),
    onu_id: int = None, frame: int = Query(0), slot: int = Query(0), port: int = Query(0),
):
    try:
        return onu_service.get_traffic(frame, slot, port, onu_id, olt=_get_olt(db, olt_id))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/{onu_id}/ports", response_model=List[ONUPortInfo], summary="Get ONU port status")
async def get_ports(
    current_user: dict = Depends(get_current_user),
    _: None = Depends(require_permission("view_subscribers")),
    db: Session = Depends(get_db),
    olt_id: Optional[int] = Query(None, description="OLT ID (defaults to first OLT)"),
    onu_id: int = None, frame: int = Query(0), slot: int = Query(0), port: int = Query(0),
):
    try:
        return onu_service.get_ports(frame, slot, port, onu_id, olt=_get_olt(db, olt_id))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/{onu_id}/detail", response_model=ONUDetail, summary="Get ONU detailed info")
async def get_detail(
    current_user: dict = Depends(get_current_user),
    _: None = Depends(require_permission("view_subscribers")),
    db: Session = Depends(get_db),
    olt_id: Optional[int] = Query(None, description="OLT ID (defaults to first OLT)"),
    onu_id: int = None, frame: int = Query(0), slot: int = Query(0), port: int = Query(0),
):
    try:
        return onu_service.get_detail(frame, slot, port, onu_id, olt=_get_olt(db, olt_id))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
