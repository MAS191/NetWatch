import psutil
import socket
import asyncio
from datetime import datetime
from typing import List, Dict
from ..models.schemas import ConnectionRecord, ProcessRecord, StatsRecord, TrafficPoint, InterfaceStats
from ..geoip.lookup import geoip_service
from .sniffer import sniffer
from collections import deque
import time
import win32api
import ipaddress

class NetworkCollector:
    def __init__(self):
        self.previous_connections = {}
        self.process_cache = {}
        self.process_objects = {} # pid -> psutil.Process (for cpu stats)
        self.dns_cache = {} # ip -> hostname
        self.publisher_cache = {} # exe_path -> publisher
        self.last_net_io = psutil.net_io_counters()
        self.last_net_io_pernic = psutil.net_io_counters(pernic=True)
        self.last_time = time.time()
        self.traffic_history = deque(maxlen=60) # Keep last 60 points (approx 2 mins if 2s poll)
        
        # Optimization: Limit concurrent DNS lookups
        self.dns_semaphore = asyncio.Semaphore(5) # Max 5 concurrent lookups

        # Start the sniffer
        try:
            sniffer.start()
        except Exception as e:
            print(f"Warning: Could not start packet sniffer: {e}")

    def is_local_ip(self, ip: str) -> bool:
        if not ip: return False
        try:
            ip_obj = ipaddress.ip_address(ip)
            return ip_obj.is_loopback or ip_obj.is_private or ip_obj.is_link_local
        except ValueError:
            return False

    def get_publisher(self, exe_path: str) -> str:
        if not exe_path: return ""
        if exe_path in self.publisher_cache: return self.publisher_cache[exe_path]
        
        publisher = ""
        try:
            # Get language/codepage pairs
            pairs = win32api.GetFileVersionInfo(exe_path, '\\VarFileInfo\\Translation')
            if pairs:
                lang, codepage = pairs[0]
                # Construct path to CompanyName
                key = f'\\StringFileInfo\\{lang:04X}{codepage:04X}\\CompanyName'
                publisher = win32api.GetFileVersionInfo(exe_path, key)
        except:
            pass
            
        self.publisher_cache[exe_path] = publisher
        return publisher

    async def resolve_hostname(self, ip: str) -> str:
        if not ip: return ""
        if ip in self.dns_cache: return self.dns_cache[ip]
        
        async with self.dns_semaphore:
            try:
                # Run blocking DNS call in thread
                hostname, _, _ = await asyncio.to_thread(socket.gethostbyaddr, ip)
                self.dns_cache[ip] = hostname
                return hostname
            except:
                self.dns_cache[ip] = "" # Cache failure to avoid retrying constantly
                return ""

    def get_process_info(self, pid: int) -> Dict:
        if pid in self.process_cache:
            # Simple cache invalidation strategy could be added, but for now we trust PID reuse isn't instant
            # Actually, we should re-fetch if we want accurate stats, but static info like name/path is fine.
            # Let's just re-fetch if it's been a while or if we want to be safe.
            # For performance, we'll cache static info.
            pass
        
        try:
            p = psutil.Process(pid)
            with p.oneshot():
                exe = p.exe()
                return {
                    "name": p.name(),
                    "username": p.username(),
                    "exe_path": exe,
                    "publisher": self.get_publisher(exe),
                    "cmdline": " ".join(p.cmdline()),
                    "create_time": p.create_time()
                }
        except (psutil.NoSuchProcess, psutil.AccessDenied, psutil.ZombieProcess):
            return {
                "name": "Unknown",
                "username": "",
                "exe_path": "",
                "publisher": "",
                "cmdline": "",
                "create_time": 0
            }

    def get_process_dynamic_stats(self, pid: int) -> Dict:
        try:
            if pid not in self.process_objects:
                self.process_objects[pid] = psutil.Process(pid)
                # First call to cpu_percent always returns 0.0
                self.process_objects[pid].cpu_percent()
            
            proc = self.process_objects[pid]
            # Normalize by CPU count to match Task Manager (0-100% across all cores)
            cpu_raw = proc.cpu_percent()
            cpu_normalized = cpu_raw / psutil.cpu_count()
            
            # Clamp to 100% to avoid spikes
            cpu_normalized = min(100.0, cpu_normalized)

            return {
                "cpu_percent": cpu_normalized,
                "memory_usage": proc.memory_info().rss
            }
        except (psutil.NoSuchProcess, psutil.AccessDenied, psutil.ZombieProcess):
            # Clean up dead process object
            if pid in self.process_objects:
                del self.process_objects[pid]
            return {"cpu_percent": 0.0, "memory_usage": 0}

    async def collect_snapshot(self) -> (List[ConnectionRecord], List[ProcessRecord], StatsRecord):
        connections = []
        process_stats = {} # pid -> {connections: 0, ...}
        
        # Get system-wide IO counters
        current_net_io = psutil.net_io_counters()
        current_time = time.time()
        
        # Calculate speeds
        time_delta = current_time - self.last_time
        if time_delta < 0.1: time_delta = 0.1 # Avoid div by zero
        
        upload_speed = int((current_net_io.bytes_sent - self.last_net_io.bytes_sent) / time_delta)
        download_speed = int((current_net_io.bytes_recv - self.last_net_io.bytes_recv) / time_delta)
        
        # Per-interface stats
        current_net_io_pernic = psutil.net_io_counters(pernic=True)
        interface_stats_list = []
        
        for nic, io in current_net_io_pernic.items():
            if nic in self.last_net_io_pernic:
                prev_io = self.last_net_io_pernic[nic]
                nic_upload_speed = int((io.bytes_sent - prev_io.bytes_sent) / time_delta)
                nic_download_speed = int((io.bytes_recv - prev_io.bytes_recv) / time_delta)
                
                # Only include active interfaces (some traffic)
                if nic_upload_speed > 0 or nic_download_speed > 0 or io.bytes_sent > 0 or io.bytes_recv > 0:
                    interface_stats_list.append(InterfaceStats(
                        name=nic,
                        bytes_sent=io.bytes_sent,
                        bytes_recv=io.bytes_recv,
                        upload_speed=nic_upload_speed,
                        download_speed=nic_download_speed
                    ))
        
        self.last_net_io = current_net_io
        self.last_net_io_pernic = current_net_io_pernic
        self.last_time = current_time
        
        # System Stats
        sys_cpu = psutil.cpu_percent(interval=None)
        # Clamp system CPU to 100%
        sys_cpu = min(100.0, sys_cpu)
        
        sys_mem = psutil.virtual_memory().percent

        # Add to history
        self.traffic_history.append(TrafficPoint(
            timestamp=datetime.now(),
            upload_speed=upload_speed,
            download_speed=download_speed,
            cpu_percent=sys_cpu,
            memory_usage=sys_mem
        ))
        
        # Iterate over connections
        try:
            # kind='inet' for IPv4/IPv6
            cons = psutil.net_connections(kind='inet')
            # Update sniffer map only if successful
            sniffer.update_connection_map(cons)
        except psutil.AccessDenied:
            print("Warning: Access Denied to net_connections. Run as Admin.")
            cons = []
        except Exception as e:
            print(f"Error getting connections: {e}")
            cons = []
        
        # Get per-process traffic stats
        pid_traffic_stats = sniffer.get_and_reset_stats()

        # Pre-resolve DNS for new IPs to avoid blocking sequentially
        unique_ips = {c.raddr.ip for c in cons if c.raddr and c.raddr.ip and c.raddr.ip not in self.dns_cache}
        if unique_ips:
            # Resolve in parallel
            await asyncio.gather(*[self.resolve_hostname(ip) for ip in unique_ips])

        for c in cons:
            if c.status == psutil.CONN_NONE:
                continue
            
            pid = c.pid or 0
            
            # Skip System Idle Process (PID 0)
            if pid == 0:
                continue

            # Remote Info
            remote_ip = c.raddr.ip if c.raddr else ""
            remote_port = c.raddr.port if c.raddr else 0
            local_ip = c.laddr.ip if c.laddr else ""
            local_port = c.laddr.port if c.laddr else 0
            
            # Filter Local Connections
            if self.is_local_ip(remote_ip):
                continue

            # Process Info
            if pid not in self.process_cache:
                self.process_cache[pid] = self.get_process_info(pid)
            
            p_info = self.process_cache[pid]
            
            geo_info = {"country": "Local", "code": "", "lat": None, "lon": None}
            if remote_ip:
                geo_info = geoip_service.lookup(remote_ip)

            conn_record = ConnectionRecord(
                pid=pid,
                process_name=p_info["name"],
                exe_path=p_info.get("exe_path", ""),
                local_ip=local_ip,
                local_port=local_port,
                remote_ip=remote_ip,
                remote_port=remote_port,
                status=c.status,
                protocol="TCP" if c.type == socket.SOCK_STREAM else "UDP",
                country=geo_info["country"],
                country_code=geo_info["code"],
                latitude=geo_info["lat"],
                longitude=geo_info["lon"],
                hostname=self.dns_cache.get(remote_ip, ""),
                first_seen=datetime.now(), # In a real diff engine, we'd preserve this
                last_seen=datetime.now()
            )
            connections.append(conn_record)

            # Aggregation
            if pid not in process_stats:
                process_stats[pid] = {
                    "info": p_info,
                    "count": 0,
                    "remote_endpoints": set()
                }
            process_stats[pid]["count"] += 1
            if remote_ip:
                process_stats[pid]["remote_endpoints"].add(remote_ip)

        # Build Process Records
        process_records = []
        for pid, data in process_stats.items():
            dynamic_stats = self.get_process_dynamic_stats(pid)
            
            # Get traffic stats from sniffer
            p_traffic = pid_traffic_stats.get(pid, {'upload': 0, 'download': 0})
            
            # Calculate speed (bytes / time_delta)
            p_upload_speed = int(p_traffic['upload'] / time_delta)
            p_download_speed = int(p_traffic['download'] / time_delta)

            process_records.append(ProcessRecord(
                pid=pid,
                name=data["info"]["name"],
                username=data["info"]["username"],
                exe_path=data["info"].get("exe_path", ""),
                publisher=data["info"].get("publisher", ""),
                cmdline=data["info"]["cmdline"],
                create_time=data["info"]["create_time"],
                cpu_percent=dynamic_stats["cpu_percent"],
                memory_usage=dynamic_stats["memory_usage"],
                num_connections=data["count"],
                upload_bytes=p_upload_speed,
                download_bytes=p_download_speed
            ))

        # Stats
        top_countries = {}
        for c in connections:
            if c.country not in top_countries:
                top_countries[c.country] = 0
            top_countries[c.country] += 1

        stats = StatsRecord(
            total_connections=len(connections),
            total_processes=len(process_records),
            bytes_sent=current_net_io.bytes_sent,
            bytes_recv=current_net_io.bytes_recv,
            upload_speed=upload_speed,
            download_speed=download_speed,
            top_countries=top_countries,
            traffic_history=list(self.traffic_history),
            interfaces=interface_stats_list
        )

        return connections, process_records, stats

collector = NetworkCollector()
