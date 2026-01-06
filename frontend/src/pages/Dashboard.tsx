import React, { useState, useEffect, useMemo, memo } from 'react';
import { SnapshotPayload, ConnectionRecord } from '../ws/types';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, PieChart, Pie, Cell, BarChart, Bar, Sector } from 'recharts';
import { ArrowDown, ArrowUp, Search, ChevronRight, ChevronDown, Activity, Server, Globe, ShieldCheck, Cpu, MemoryStick } from 'lucide-react';
import * as Flags from 'country-flag-icons/react/3x2';
import InterfaceTable from '../components/InterfaceTable';
import { IPDetails } from '../components/IPDetails';
import { PublicIPWidget } from '../components/PublicIPWidget';

// Safe electron import
const ipcRenderer = (window as any).require ? (window as any).require('electron').ipcRenderer : null;

const formatBytes = (bytes: number) => {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
};

// Optimization: Memoized Chart Components to prevent re-renders on every tick if data hasn't changed significantly
const TrafficChart = memo(({ data }: { data: any[] }) => (
    <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data}>
        <defs>
            <linearGradient id="colorDown" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#10b981" stopOpacity={0.3}/>
            <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
            </linearGradient>
            <linearGradient id="colorUp" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3}/>
            <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
            </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="#334155" vertical={false} />
        <XAxis dataKey="time" hide />
        <YAxis hide />
        <Tooltip 
            contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', color: '#f3f4f6', borderRadius: '8px' }}
            itemStyle={{ fontSize: '12px' }}
            formatter={(value: number) => [formatBytes(value) + '/s']}
        />
        <Area 
            type="monotone" 
            dataKey="download" 
            stroke="#10b981" 
            strokeWidth={2} 
            fillOpacity={1} 
            fill="url(#colorDown)" 
            isAnimationActive={false} 
        />
        <Area 
            type="monotone" 
            dataKey="upload" 
            stroke="#3b82f6" 
            strokeWidth={2} 
            fillOpacity={1} 
            fill="url(#colorUp)" 
            isAnimationActive={false}
        />
        </AreaChart>
    </ResponsiveContainer>
));

const ProtocolChart = memo(({ data, activeIndex, onEnter, onLeave, COLORS }: any) => (
    <ResponsiveContainer width="100%" height="100%">
        <PieChart>
            <Pie
                activeIndex={activeIndex ?? -1}
                activeShape={renderActiveShape}
                data={data}
                cx="50%"
                cy="50%"
                innerRadius={60}
                outerRadius={80}
                paddingAngle={2}
                dataKey="value"
                stroke="none"
                onMouseEnter={onEnter}
                onMouseLeave={onLeave}
                isAnimationActive={false}
            >
                {data.map((_entry: any, index: number) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
            </Pie>
            <Tooltip active={false} />
        </PieChart>
    </ResponsiveContainer>
));

const getFlag = (code: string) => {
    if (!code || code === 'LOC') return null;
    const FlagComponent = (Flags as any)[code];
    return FlagComponent ? <FlagComponent className="w-4 h-3 rounded-[1px] shadow-sm inline-block mr-1" /> : null;
};

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899'];

const PORT_NAMES: Record<string, string> = {
    '20': 'FTP-DATA',
    '21': 'FTP',
    '22': 'SSH',
    '23': 'Telnet',
    '25': 'SMTP',
    '53': 'DNS',
    '67': 'DHCP',
    '68': 'DHCP',
    '69': 'TFTP',
    '80': 'HTTP',
    '110': 'POP3',
    '123': 'NTP',
    '137': 'NetBIOS',
    '138': 'NetBIOS',
    '139': 'NetBIOS',
    '143': 'IMAP',
    '161': 'SNMP',
    '162': 'SNMP',
    '389': 'LDAP',
    '443': 'HTTPS',
    '445': 'SMB',
    '587': 'SMTP',
    '636': 'LDAPS',
    '993': 'IMAPS',
    '995': 'POP3S',
    '1433': 'MSSQL',
    '1521': 'Oracle',
    '3306': 'MySQL',
    '3389': 'RDP',
    '5432': 'PostgreSQL',
    '5900': 'VNC',
    '6379': 'Redis',
    '8000': 'HTTP-Alt',
    '8080': 'HTTP-Proxy',
    '8443': 'HTTPS-Alt',
    '27017': 'MongoDB',
};

const renderActiveShape = (props: any) => {
  const { cx, cy, innerRadius, outerRadius, startAngle, endAngle, fill } = props;
  return (
    <g>
      <Sector
        cx={cx}
        cy={cy}
        innerRadius={innerRadius}
        outerRadius={outerRadius + 6}
        startAngle={startAngle}
        endAngle={endAngle}
        fill={fill}
      />
      <Sector
        cx={cx}
        cy={cy}
        startAngle={startAngle}
        endAngle={endAngle}
        innerRadius={innerRadius - 8}
        outerRadius={innerRadius}
        fill={fill}
        fillOpacity={0.15}
      />
    </g>
  );
};

interface AppGroup {
    name: string;
    exe_path: string;
    publisher?: string;
    connections: ConnectionRecord[];
    countries: Set<string>;
    countryCodes: Set<string>;
}

export const Dashboard = ({ data }: { data: SnapshotPayload }) => {
  const [filter, setFilter] = useState('');
  const [icons, setIcons] = useState<Record<string, string>>({});
  const [expandedApps, setExpandedApps] = useState<Set<string>>(new Set());
  const [activeProtocolIndex, setActiveProtocolIndex] = useState<number | null>(null);

  // Group connections by App
  const groupedApps = useMemo(() => {
    const groups: Record<string, AppGroup> = {};
    
    data.connections.forEach(conn => {
        if (filter && !conn.process_name.toLowerCase().includes(filter.toLowerCase()) && 
            !conn.remote_ip.includes(filter) && 
            !conn.country.toLowerCase().includes(filter.toLowerCase())) {
            return;
        }

        const key = conn.exe_path || conn.process_name;
        if (!groups[key]) {
            // Find process record to get publisher
            const proc = data.processes.find(p => p.pid === conn.pid);
            groups[key] = {
                name: conn.process_name,
                exe_path: conn.exe_path,
                publisher: proc?.publisher,
                connections: [],
                countries: new Set(),
                countryCodes: new Set()
            };
        }
        groups[key].connections.push(conn);
        if (conn.country !== 'Unknown' && conn.country !== 'Local') {
            groups[key].countries.add(conn.country);
            if (conn.country_code) groups[key].countryCodes.add(conn.country_code);
        }
    });
    
    return Object.values(groups).sort((a, b) => b.connections.length - a.connections.length);
  }, [data.connections, filter]);

  // Stats for Graphs
  const protocolStats = useMemo(() => {
      const stats: Record<string, number> = {};
      data.connections.forEach(c => {
          const p = c.protocol || 'UNKNOWN';
          stats[p] = (stats[p] || 0) + 1;
      });
      return Object.entries(stats).map(([name, value]) => ({ name, value }));
  }, [data.connections]);

  const portStats = useMemo(() => {
      const stats: Record<string, number> = {};
      data.connections.forEach(c => {
          const p = c.remote_port ? c.remote_port.toString() : '0';
          stats[p] = (stats[p] || 0) + 1;
      });
      return Object.entries(stats)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 5)
          .map(([port, value]) => ({ 
              name: PORT_NAMES[port] ? `${PORT_NAMES[port]} (${port})` : port, 
              value 
          }));
  }, [data.connections]);

  // Fetch Icons
  useEffect(() => {
    if (!ipcRenderer) {
        console.log("Electron IPC not available");
        return;
    }

    const fetchIcons = async () => {
        const newIcons = { ...icons };
        let changed = false;

        for (const app of groupedApps) {
            if (app.exe_path && !newIcons[app.exe_path]) {
                try {
                    // console.log("Fetching icon for:", app.exe_path);
                    const iconData = await ipcRenderer.invoke('get-app-icon', app.exe_path);
                    if (iconData) {
                        newIcons[app.exe_path] = iconData;
                        changed = true;
                    }
                } catch (e) {
                    console.error("Failed to fetch icon for", app.exe_path, e);
                }
            }
        }

        if (changed) setIcons(newIcons);
    };

    fetchIcons();
  }, [groupedApps]);

  const toggleExpand = (key: string) => {
    const newSet = new Set(expandedApps);
    if (newSet.has(key)) newSet.delete(key);
    else newSet.add(key);
    setExpandedApps(newSet);
  };

  const graphData = useMemo(() => data.stats.traffic_history.map(p => ({
    time: new Date(p.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
    upload: p.upload_speed,
    download: p.download_speed,
    cpu: p.cpu_percent || 0,
    memory: p.memory_usage || 0
  })), [data.stats.traffic_history]);

  return (
    <div className="flex flex-col xl:flex-row gap-6 h-full overflow-hidden">
      {/* Left Column: Stats & Graphs */}
      <div className="xl:w-[400px] flex flex-col gap-6 shrink-0 overflow-y-auto pr-2 pb-4">
        
        {/* Traffic Graph */}
        <div className="glass-panel rounded-xl p-6 h-64 flex flex-col shrink-0">
            <div className="flex justify-between items-center mb-4">
            <h3 className="text-sm font-semibold text-slate-300 uppercase tracking-wider flex items-center gap-2">
                <Activity size={16} className="text-blue-400"/> Traffic
            </h3>
            <div className="flex gap-3 text-xs">
                <div className="flex items-center gap-1 text-emerald-400">
                <ArrowDown size={12} />
                <span className="font-mono">{formatBytes(data.stats.download_speed)}/s</span>
                </div>
                <div className="flex items-center gap-1 text-blue-400">
                <ArrowUp size={12} />
                <span className="font-mono">{formatBytes(data.stats.upload_speed)}/s</span>
                </div>
            </div>
            </div>
            <div className="flex-1 w-full min-h-0">
                <TrafficChart data={graphData} />
            </div>
        </div>

        {/* Protocol Distribution */}
        <div className="glass-panel rounded-xl p-6 h-64 flex flex-col shrink-0">
            <h3 className="text-sm font-semibold text-slate-300 uppercase tracking-wider mb-4 flex items-center gap-2">
                <Globe size={16} className="text-purple-400"/> Protocols
            </h3>
            <div className="flex-1 w-full min-h-0 relative">
                <ProtocolChart 
                    data={protocolStats} 
                    activeIndex={activeProtocolIndex} 
                    onEnter={(_: any, index: number) => setActiveProtocolIndex(index)} 
                    onLeave={() => setActiveProtocolIndex(null)} 
                    COLORS={COLORS} 
                />
                {/* Center Label */}
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-center pointer-events-none transition-all duration-200">
                    {activeProtocolIndex !== null && protocolStats[activeProtocolIndex] ? (
                        <>
                            <div className="text-2xl font-bold text-slate-200">{protocolStats[activeProtocolIndex].value}</div>
                            <div className="text-[10px] text-slate-500 uppercase tracking-wider">{protocolStats[activeProtocolIndex].name}</div>
                            <div className="text-[9px] text-slate-600 font-mono mt-1">
                                {data.connections.length > 0 ? ((protocolStats[activeProtocolIndex].value / data.connections.length) * 100).toFixed(1) : '0.0'}%
                            </div>
                        </>
                    ) : (
                        <>
                            <div className="text-2xl font-bold text-slate-200">{data.connections.length}</div>
                            <div className="text-[10px] text-slate-500 uppercase tracking-wider">Total</div>
                        </>
                    )}
                </div>
            </div>
        </div>

        {/* Top Ports */}
        <div className="glass-panel rounded-xl p-6 h-64 flex flex-col shrink-0">
            <h3 className="text-sm font-semibold text-slate-300 uppercase tracking-wider mb-4 flex items-center gap-2">
                <Server size={16} className="text-amber-400"/> Top Ports
            </h3>
            <div className="flex-1 w-full min-h-0">
                <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={portStats} layout="vertical" margin={{ left: 0, right: 20, top: 5, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#334155" opacity={0.3} />
                        <XAxis type="number" hide />
                        <YAxis 
                            type="category" 
                            dataKey="name" 
                            stroke="#94a3b8" 
                            fontSize={11} 
                            tickLine={false} 
                            axisLine={false} 
                            width={90} 
                        />
                        <Tooltip 
                            cursor={{fill: 'rgba(255,255,255,0.05)'}}
                            contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', color: '#f3f4f6', borderRadius: '8px', fontSize: '12px' }}
                            formatter={(value: number) => [`${value} Connections`, 'Count']}
                        />
                        <Bar dataKey="value" radius={[0, 4, 4, 0]} barSize={16} isAnimationActive={false}>
                            {portStats.map((_entry, index) => (
                                <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                            ))}
                        </Bar>
                    </BarChart>
                </ResponsiveContainer>
            </div>
        </div>

        {/* Network Interfaces */}
        <div className="h-64 shrink-0">
            <InterfaceTable interfaces={data.stats.interfaces || []} />
        </div>

        {/* External IP Widget */}
        <PublicIPWidget />
        
      </div>

      {/* Right Column: System Stats & Grouped Connections Table */}
      <div className="flex-1 flex flex-col gap-6 min-h-0 overflow-hidden">
        
        {/* System Stats Graphs */}
        <div className="h-48 shrink-0 flex gap-6">
            {/* CPU Graph */}
            <div className="glass-panel rounded-xl p-6 flex-1 flex flex-col">
                <div className="flex justify-between items-center mb-4">
                    <h3 className="text-sm font-semibold text-slate-300 uppercase tracking-wider flex items-center gap-2">
                        <Cpu size={16} className="text-amber-400"/> CPU Usage
                    </h3>
                    <span className="text-xs font-mono text-amber-400">
                        {graphData.length > 0 ? graphData[graphData.length - 1].cpu.toFixed(1) : 0}%
                    </span>
                </div>
                <div className="flex-1 w-full min-h-0">
                    <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={graphData}>
                            <defs>
                                <linearGradient id="colorCpu" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.3}/>
                                    <stop offset="95%" stopColor="#f59e0b" stopOpacity={0}/>
                                </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" stroke="#334155" vertical={false} opacity={0.5} />
                            <XAxis dataKey="time" hide />
                            <YAxis hide domain={[0, 100]} />
                            <Tooltip 
                                contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', color: '#f3f4f6', borderRadius: '8px', fontSize: '12px' }}
                                formatter={(value: number) => [value.toFixed(1) + '%', 'CPU']}
                            />
                            <Area 
                                type="monotone" 
                                dataKey="cpu" 
                                stroke="#f59e0b" 
                                strokeWidth={2} 
                                fillOpacity={1} 
                                fill="url(#colorCpu)" 
                                isAnimationActive={true}
                                animationDuration={500}
                            />
                        </AreaChart>
                    </ResponsiveContainer>
                </div>
            </div>

            {/* Memory Graph */}
            <div className="glass-panel rounded-xl p-6 flex-1 flex flex-col">
                <div className="flex justify-between items-center mb-4">
                    <h3 className="text-sm font-semibold text-slate-300 uppercase tracking-wider flex items-center gap-2">
                        <MemoryStick size={16} className="text-purple-400"/> Memory
                    </h3>
                    <span className="text-xs font-mono text-purple-400">
                        {graphData.length > 0 ? graphData[graphData.length - 1].memory.toFixed(1) : 0}%
                    </span>
                </div>
                <div className="flex-1 w-full min-h-0">
                    <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={graphData}>
                            <defs>
                                <linearGradient id="colorMem" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="5%" stopColor="#a855f7" stopOpacity={0.3}/>
                                    <stop offset="95%" stopColor="#a855f7" stopOpacity={0}/>
                                </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" stroke="#334155" vertical={false} opacity={0.5} />
                            <XAxis dataKey="time" hide />
                            <YAxis hide domain={[0, 100]} />
                            <Tooltip 
                                contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', color: '#f3f4f6', borderRadius: '8px', fontSize: '12px' }}
                                formatter={(value: number) => [value.toFixed(1) + '%', 'Memory']}
                            />
                            <Area 
                                type="monotone" 
                                dataKey="memory" 
                                stroke="#a855f7" 
                                strokeWidth={2} 
                                fillOpacity={1} 
                                fill="url(#colorMem)" 
                                isAnimationActive={true}
                                animationDuration={500}
                            />
                        </AreaChart>
                    </ResponsiveContainer>
                </div>
            </div>
        </div>

        <div className="glass-panel rounded-xl flex-1 flex flex-col overflow-hidden min-h-0">
            <div className="p-4 border-b border-white/5 flex gap-4 items-center shrink-0">
            <div className="relative flex-1 max-w-md">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={16} />
                <input 
                type="text" 
                placeholder="Search apps, IPs, countries..." 
                className="w-full bg-slate-900/50 border border-white/10 rounded-lg pl-10 pr-4 py-2 text-sm text-slate-200 focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/50 transition-all"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                />
            </div>
            <div className="text-xs text-slate-500 flex gap-4">
                <span>Showing {groupedApps.length} applications</span>
                {!ipcRenderer && <span className="text-amber-500">Browser Mode (No Icons)</span>}
            </div>
            </div>

            <div className="overflow-auto flex-1">
            <table className="w-full text-left text-sm">
            <thead className="bg-slate-900/80 text-slate-400 uppercase text-xs sticky top-0 backdrop-blur-md z-10">
                <tr>
                <th className="px-6 py-4 font-semibold w-12"></th>
                <th className="px-6 py-4 font-semibold">Application</th>
                <th className="px-6 py-4 font-semibold">Connections</th>
                <th className="px-6 py-4 font-semibold">Locations</th>
                </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
                {groupedApps.map((app) => {
                    const key = app.exe_path || app.name;
                    const isExpanded = expandedApps.has(key);
                    const icon = icons[app.exe_path];

                    return (
                        <React.Fragment key={key}>
                            <tr 
                                className="hover:bg-white/5 transition-colors cursor-pointer group"
                                onClick={() => toggleExpand(key)}
                            >
                                <td className="px-6 py-3 text-slate-500">
                                    {isExpanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                                </td>
                                <td className="px-6 py-3 font-medium text-slate-200 flex items-center gap-3">
                                    {icon ? (
                                        <img src={icon} alt="" className="w-6 h-6" />
                                    ) : (
                                        <div className="w-6 h-6 rounded bg-slate-700 flex items-center justify-center text-xs font-bold text-slate-400">
                                            {app.name.substring(0, 1).toUpperCase()}
                                        </div>
                                    )}
                                    <div className="flex flex-col">
                                        <span className="text-base flex items-center gap-2">
                                            {app.name}
                                            {app.publisher && (
                                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-400 border border-blue-500/20 flex items-center gap-1" title={app.publisher}>
                                                    <ShieldCheck size={10} /> Verified
                                                </span>
                                            )}
                                        </span>
                                        {app.publisher && <span className="text-xs text-slate-500">{app.publisher}</span>}
                                    </div>
                                </td>
                                <td className="px-6 py-3 text-slate-300 font-mono">
                                    <span className="bg-slate-800 px-2 py-1 rounded text-xs border border-white/5">
                                        {app.connections.length}
                                    </span>
                                </td>
                                <td className="px-6 py-3">
                                    <div className="flex flex-wrap gap-2">
                                        {Array.from(app.countryCodes).slice(0, 5).map(code => (
                                            <span key={code} title={code}>{getFlag(code)}</span>
                                        ))}
                                        {app.countryCodes.size > 5 && (
                                            <span className="text-xs text-slate-500">+{app.countryCodes.size - 5}</span>
                                        )}
                                    </div>
                                </td>
                            </tr>
                            {isExpanded && (
                                <tr className="bg-slate-900/30">
                                    <td colSpan={4} className="p-0">
                                        <div className="border-y border-white/5 bg-black/20">
                                            <table className="w-full text-xs text-slate-400">
                                                <thead className="bg-white/5">
                                                    <tr>
                                                        <th className="px-6 py-2 pl-20">Remote Host</th>
                                                        <th className="px-6 py-2">Port</th>
                                                        <th className="px-6 py-2">Protocol</th>
                                                        <th className="px-6 py-2">Location</th>
                                                        <th className="px-6 py-2">Status</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {app.connections.map((conn, idx) => (
                                                        <tr key={idx} className="hover:bg-white/5">
                                                            <td className="px-6 py-2 pl-20 font-mono text-slate-300">
                                                                <div className="flex flex-col">
                                                                    <IPDetails ip={conn.remote_ip} fallbackHostname={conn.hostname} />
                                                                </div>
                                                            </td>
                                                            <td className="px-6 py-2 font-mono">
                                                                {conn.remote_port}
                                                                {PORT_NAMES[conn.remote_port.toString()] && (
                                                                    <span className="ml-2 text-slate-500 text-xs">
                                                                        {PORT_NAMES[conn.remote_port.toString()]}
                                                                    </span>
                                                                )}
                                                            </td>
                                                            <td className="px-6 py-2">{conn.protocol}</td>
                                                            <td className="px-6 py-2 flex items-center gap-2">
                                                                {getFlag(conn.country_code)} {conn.country}
                                                            </td>
                                                            <td className="px-6 py-2">{conn.status}</td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    </td>
                                </tr>
                            )}
                        </React.Fragment>
                    );
                })}
            </tbody>
            </table>
        </div>
      </div>
      </div>
    </div>
  );
};