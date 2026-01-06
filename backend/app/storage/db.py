import aiosqlite
import os
import sys
from datetime import datetime
import json
from typing import List, Optional
from ..models.schemas import AlertRecord, ConnectionRecord

# Determine base path for data storage (works for Dev and PyInstaller OneDir/OneFile)
if getattr(sys, 'frozen', False):
    BASE_DIR = os.path.dirname(sys.executable)
else:
    BASE_DIR = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

DB_PATH = os.path.join(BASE_DIR, "netwatch.db")

async def init_db():
    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute("""
            CREATE TABLE IF NOT EXISTS connections (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                timestamp TEXT,
                pid INTEGER,
                remote_ip TEXT,
                remote_port INTEGER,
                process_name TEXT,
                protocol TEXT,
                status TEXT,
                country TEXT
            )
        """)
        await db.execute("""
            CREATE TABLE IF NOT EXISTS alerts (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                timestamp TEXT,
                severity TEXT,
                message TEXT,
                rule_name TEXT,
                details TEXT,
                acknowledged INTEGER DEFAULT 0
            )
        """)
        await db.execute("""
            CREATE TABLE IF NOT EXISTS settings (
                key TEXT PRIMARY KEY,
                value TEXT
            )
        """)
        await db.commit()

async def save_connection_snapshot(connections: List[ConnectionRecord]):
    # For MVP, maybe we don't save EVERY snapshot to DB to avoid bloat, 
    # but we can save "events" or just periodic samples. 
    # The prompt asks for "periodic snapshots (e.g., every 5 seconds)".
    # We will implement a simple insert for now.
    # In a real app, we might want to batch this or only store changes.
    ts = datetime.now().isoformat()
    async with aiosqlite.connect(DB_PATH) as db:
        await db.executemany("""
            INSERT INTO connections (timestamp, pid, remote_ip, remote_port, process_name, protocol, status, country)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """, [
            (ts, c.pid, c.remote_ip, c.remote_port, c.process_name, c.protocol, c.status, c.country)
            for c in connections
        ])
        await db.commit()

async def save_alert(alert: AlertRecord):
    async with aiosqlite.connect(DB_PATH) as db:
        cursor = await db.execute("""
            INSERT INTO alerts (timestamp, severity, message, rule_name, details, acknowledged)
            VALUES (?, ?, ?, ?, ?, ?)
        """, (
            alert.timestamp.isoformat(),
            alert.severity,
            alert.message,
            alert.rule_name,
            json.dumps(alert.details),
            1 if alert.acknowledged else 0
        ))
        await db.commit()
        return cursor.lastrowid

async def get_alerts(limit: int = 100, offset: int = 0):
    async with aiosqlite.connect(DB_PATH) as db:
        db.row_factory = aiosqlite.Row
        async with db.execute("SELECT * FROM alerts ORDER BY timestamp DESC LIMIT ? OFFSET ?", (limit, offset)) as cursor:
            rows = await cursor.fetchall()
            return [
                AlertRecord(
                    id=row['id'],
                    timestamp=datetime.fromisoformat(row['timestamp']),
                    severity=row['severity'],
                    message=row['message'],
                    rule_name=row['rule_name'],
                    details=json.loads(row['details']),
                    acknowledged=bool(row['acknowledged'])
                ) for row in rows
            ]

async def get_settings():
    async with aiosqlite.connect(DB_PATH) as db:
        db.row_factory = aiosqlite.Row
        async with db.execute("SELECT * FROM settings") as cursor:
            rows = await cursor.fetchall()
            return {row['key']: row['value'] for row in rows}

async def update_setting(key: str, value: str):
    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute("INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)", (key, value))
        await db.commit()
