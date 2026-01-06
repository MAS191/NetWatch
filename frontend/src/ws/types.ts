export interface ConnectionRecord {
    pid: number;
    process_name: string;
    exe_path: string;
    local_ip: string;
    local_port: number;
    remote_ip: string;
    remote_port: number;
    status: string;
    protocol: string;
    country: string;
    country_code: string;
    latitude: number | null;
    longitude: number | null;
    hostname: string;
    first_seen: string;
    last_seen: string;
}

export interface ProcessRecord {
    pid: number;
    name: string;
    username: string;
    exe_path: string;
    publisher?: string;
    cmdline: string;
    create_time: number;
    cpu_percent: number;
    memory_usage: number;
    num_connections: number;
    upload_bytes: number;
    download_bytes: number;
}

export interface AlertRecord {
    id?: number;
    timestamp: string;
    severity: string;
    message: string;
    rule_name: string;
    details: any;
    acknowledged: boolean;
}

export interface TrafficPoint {
    timestamp: string;
    upload_speed: number;
    download_speed: number;
    cpu_percent: number;
    memory_usage: number;
}

export interface InterfaceStats {
    name: string;
    bytes_sent: number;
    bytes_recv: number;
    upload_speed: number;
    download_speed: number;
}

export interface StatsRecord {
    total_connections: number;
    total_processes: number;
    bytes_sent: number;
    bytes_recv: number;
    upload_speed: number;
    download_speed: number;
    top_countries: Record<string, number>;
    traffic_history: TrafficPoint[];
    interfaces: InterfaceStats[];
}

export interface SnapshotPayload {
    timestamp: string;
    connections: ConnectionRecord[];
    processes: ProcessRecord[];
    stats: StatsRecord;
    alerts: AlertRecord[];
}
