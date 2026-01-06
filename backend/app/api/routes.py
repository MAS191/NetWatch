from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Depends
from typing import List
import asyncio
import json
from datetime import datetime
from ..collector.network import collector
from ..rules.engine import rules_engine
from ..storage.db import save_connection_snapshot, save_alert, get_alerts, get_settings, update_setting
from ..models.schemas import SnapshotPayload, Settings, AlertRecord

router = APIRouter()

class ConnectionManager:
    def __init__(self):
        self.active_connections: List[WebSocket] = []

    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        self.active_connections.append(websocket)

    def disconnect(self, websocket: WebSocket):
        self.active_connections.remove(websocket)

    async def broadcast(self, message: str):
        for connection in self.active_connections:
            try:
                await connection.send_text(message)
            except:
                pass

manager = ConnectionManager()

@router.get("/health")
async def health():
    return {"status": "ok"}

@router.get("/settings")
async def read_settings():
    return await get_settings()

@router.post("/settings")
async def update_settings(settings: Settings):
    # Save individual keys
    await update_setting("polling_interval", str(settings.polling_interval))
    await update_setting("retention_days", str(settings.retention_days))
    await update_setting("geoip_path", settings.geoip_path)
    return {"status": "updated"}

@router.get("/alerts")
async def read_alerts(limit: int = 100, offset: int = 0):
    return await get_alerts(limit, offset)

@router.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await manager.connect(websocket)
    try:
        while True:
            # Wait for messages from client if needed (e.g. commands)
            # For now, we just keep the connection open and push data from the background task
            data = await websocket.receive_text()
    except WebSocketDisconnect:
        manager.disconnect(websocket)

async def background_monitor():
    while True:
        try:
            # Collect
            connections, processes, stats = await collector.collect_snapshot()
            
            # Rules
            new_alerts = rules_engine.check_rules(connections)
            for alert in new_alerts:
                await save_alert(alert)

            # Save Snapshot (periodically, maybe not every loop in real app, but here we do)
            # await save_connection_snapshot(connections) 

            # Broadcast
            payload = SnapshotPayload(
                timestamp=datetime.now(),
                connections=connections,
                processes=processes,
                stats=stats,
                alerts=new_alerts
            )
            
            # Serialize manually or use pydantic's json()
            await manager.broadcast(payload.model_dump_json())
            
        except Exception as e:
            print(f"Error in monitor loop: {e}")
        
        # Optimization: Adaptive polling or just slightly relaxed
        await asyncio.sleep(2) # Polling interval
