import json
import asyncio
from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from app.core.events import realtime_bus

router = APIRouter()


@router.websocket("/ws/updates")
async def ws_updates(websocket: WebSocket):
    await websocket.accept()
    queue = realtime_bus.subscribe()
    try:
        while True:
            event = await queue.get()
            await websocket.send_text(event)
    except WebSocketDisconnect:
        pass
    finally:
        realtime_bus.unsubscribe(queue)
