from pydantic import BaseModel
from typing import List, Optional, Dict, Any
from datetime import datetime

class ConnectionRecord(BaseModel):
    pid: int
    process_name: str
    exe_path: str = ""
    local_ip: str
    local_port: int
    remote_ip: str
    remote_port: int
    status: str
    protocol: str
    country: str = "Unknown"
    country_code: str = ""
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    hostname: str = ""
    first_seen: datetime
    last_seen: datetime

class ProcessRecord(BaseModel):
    pid: int
    name: str
    username: str
    exe_path: str
    publisher: str = ""
    cmdline: str
    create_time: float
    cpu_percent: float = 0.0
    memory_usage: int = 0
    num_connections: int = 0
    upload_bytes: int = 0
    download_bytes: int = 0

class AlertRecord(BaseModel):
    id: Optional[int] = None
    timestamp: datetime
    severity: str  # info, warning, critical
    message: str
    rule_name: str
    details: Dict[str, Any]
    acknowledged: bool = False

class TrafficPoint(BaseModel):
    timestamp: datetime
    upload_speed: int
    download_speed: int
    cpu_percent: float = 0.0
    memory_usage: float = 0.0

class InterfaceStats(BaseModel):
    name: str
    bytes_sent: int
    bytes_recv: int
    upload_speed: int
    download_speed: int

class StatsRecord(BaseModel):
    total_connections: int
    total_processes: int
    bytes_sent: int
    bytes_recv: int
    upload_speed: int
    download_speed: int
    top_countries: Dict[str, int]
    traffic_history: List[TrafficPoint]
    interfaces: List[InterfaceStats] = []

class SnapshotPayload(BaseModel):
    timestamp: datetime
    connections: List[ConnectionRecord]
    processes: List[ProcessRecord]
    stats: StatsRecord
    alerts: List[AlertRecord]

class Settings(BaseModel):
    polling_interval: int = 2
    retention_days: int = 7
    geoip_path: str = "data/GeoLite2-Country.mmdb"
    mute_rules: List[str] = []
