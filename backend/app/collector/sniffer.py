import threading
import time
from scapy.all import sniff, IP, TCP, UDP, IPv6
from collections import defaultdict
import psutil
import socket

class PacketSniffer:
    def __init__(self):
        self.pid_traffic = defaultdict(lambda: {'upload': 0, 'download': 0})
        self.connection_map = {} # (local_ip, local_port, remote_ip, remote_port) -> pid
        self.running = False
        self.thread = None
        self.lock = threading.Lock()

    def update_connection_map(self, connections):
        """
        Updates the mapping of network flows to PIDs based on the latest snapshot.
        """
        new_map = {}
        for conn in connections:
            if conn.status == psutil.CONN_NONE:
                continue
            
            # We only care about established connections for traffic accounting usually,
            # but tracking all is safer.
            if conn.laddr and conn.raddr:
                # Key: (LocalIP, LocalPort, RemoteIP, RemotePort)
                # Ensure IPs are strings
                l_ip = str(conn.laddr.ip)
                r_ip = str(conn.raddr.ip)
                
                # Handle IPv4-mapped IPv6 addresses (e.g. ::ffff:192.168.1.1)
                if l_ip.startswith("::ffff:"): l_ip = l_ip[7:]
                if r_ip.startswith("::ffff:"): r_ip = r_ip[7:]

                key = (l_ip, conn.laddr.port, r_ip, conn.raddr.port)
                new_map[key] = conn.pid
        
        with self.lock:
            self.connection_map = new_map

    def _process_packet(self, packet):
        try:
            src_ip = None
            dst_ip = None
            src_port = None
            dst_port = None
            proto = None

            if IP in packet:
                ip_layer = packet[IP]
                src_ip = ip_layer.src
                dst_ip = ip_layer.dst
                proto = ip_layer.proto
            elif IPv6 in packet:
                ip_layer = packet[IPv6]
                src_ip = ip_layer.src
                dst_ip = ip_layer.dst
                proto = ip_layer.nh
            else:
                return

            if proto == 6: # TCP
                if TCP not in packet: return
                proto_layer = packet[TCP]
                src_port = proto_layer.sport
                dst_port = proto_layer.dport
            elif proto == 17: # UDP
                if UDP not in packet: return
                proto_layer = packet[UDP]
                src_port = proto_layer.sport
                dst_port = proto_layer.dport
            else:
                return

            length = len(packet)
            
            pid = None
            direction = None

            # Fast lookup key construction
            # Outgoing
            key_out = (src_ip, src_port, dst_ip, dst_port)
            # Incoming
            key_in = (dst_ip, dst_port, src_ip, src_port)

            with self.lock:
                if key_out in self.connection_map:
                    pid = self.connection_map[key_out]
                    direction = 'upload'
                elif key_in in self.connection_map:
                    pid = self.connection_map[key_in]
                    direction = 'download'

            if pid:
                self.pid_traffic[pid][direction] += length
        except Exception:
            # Ignore packet processing errors to keep sniffer alive
            pass

    def start(self):
        if self.running:
            return
        self.running = True
        self.thread = threading.Thread(target=self._sniff_loop, daemon=True)
        self.thread.start()
        print("Packet sniffer started.")

    def _sniff_loop(self):
        # BPF Filter to ignore local traffic (Loopback)
        # Note: Scapy/Npcap might have issues with complex BPF on some systems.
        # We'll keep it simple.
        bpf_filter = "not (src net 127.0.0.0/8 or dst net 127.0.0.0/8)"

        while self.running:
            try:
                # store=0 prevents memory leaks
                sniff(filter=bpf_filter, prn=self._process_packet, store=0)
            except Exception as e:
                print(f"Sniffer error: {e}. Restarting in 1s...")
                time.sleep(1)


    def get_and_reset_stats(self):
        """
        Returns the traffic stats since last call and resets counters.
        """
        stats = {}
        # Create a copy and reset
        for pid, data in self.pid_traffic.items():
            stats[pid] = dict(data)
            data['upload'] = 0
            data['download'] = 0
        return stats

sniffer = PacketSniffer()
