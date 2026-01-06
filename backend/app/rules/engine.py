from typing import List
from ..models.schemas import ConnectionRecord, AlertRecord
from datetime import datetime

class RulesEngine:
    def __init__(self):
        self.seen_countries = set()
        self.seen_remote_ips = set()
        self.suspicious_ports = {23, 445, 3389} # Example

    def check_rules(self, connections: List[ConnectionRecord]) -> List[AlertRecord]:
        alerts = []
        
        for conn in connections:
            # Rule: New Country
            if conn.country != "Unknown" and conn.country != "Local" and conn.country not in self.seen_countries:
                self.seen_countries.add(conn.country)
                alerts.append(AlertRecord(
                    timestamp=datetime.now(),
                    severity="info",
                    message=f"New country observed: {conn.country}",
                    rule_name="new_country",
                    details={"country": conn.country, "pid": conn.pid, "process": conn.process_name}
                ))

            # Rule: Suspicious Port
            if conn.remote_port in self.suspicious_ports and conn.status == "ESTABLISHED":
                alerts.append(AlertRecord(
                    timestamp=datetime.now(),
                    severity="warning",
                    message=f"Connection to suspicious port {conn.remote_port}",
                    rule_name="suspicious_port",
                    details={"port": conn.remote_port, "remote_ip": conn.remote_ip, "process": conn.process_name}
                ))

        return alerts

rules_engine = RulesEngine()
