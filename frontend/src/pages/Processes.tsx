import React, { useState, useEffect, useMemo } from 'react';
import { SnapshotPayload, ProcessRecord } from '../ws/types';
import { Search, ChevronRight, ChevronDown, ShieldCheck, Terminal } from 'lucide-react';
import { IPDetails } from '../components/IPDetails';

// Safe electron import
const ipcRenderer = (window as any).require ? (window as any).require('electron').ipcRenderer : null;

// Virtualization threshold: if more than 50 groups, we might need simple limiting for now
// But since the user wants robustness, let's keep rendering simple but make sure components are light.
// The IPDetails comp handles its own state, which is good.

interface ProcessGroup {
    name: string;
    exe_path: string;
    publisher?: string;
    processes: ProcessRecord[];
    totalConnections: number;
    totalCpu: number;
    totalMemory: number;
    totalUpload: number;
    totalDownload: number;
}

const formatMemory = (bytes: number) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
};

const formatBytes = (bytes: number) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
};

export const Processes = ({ data }: { data: SnapshotPayload }) => {
  const [filter, setFilter] = useState('');
  const [icons, setIcons] = useState<Record<string, string>>({});
  const [expandedApps, setExpandedApps] = useState<Set<string>>(new Set());

  // Group processes by App
  const groupedProcesses = useMemo(() => {
    const groups: Record<string, ProcessGroup> = {};
    
    data.processes.forEach(proc => {
        if (filter && !proc.name.toLowerCase().includes(filter.toLowerCase()) && 
            !proc.exe_path.toLowerCase().includes(filter.toLowerCase()) &&
            !proc.pid.toString().includes(filter)) {
            return;
        }

        const key = proc.exe_path || proc.name;
        if (!groups[key]) {
            groups[key] = {
                name: proc.name,
                exe_path: proc.exe_path,
                publisher: proc.publisher,
                processes: [],
                totalConnections: 0,
                totalCpu: 0,
                totalMemory: 0,
                totalUpload: 0,
                totalDownload: 0
            };
        }
        groups[key].processes.push(proc);
        groups[key].totalConnections += proc.num_connections;
        groups[key].totalCpu += (proc.cpu_percent || 0);
        groups[key].totalMemory += (proc.memory_usage || 0);
        groups[key].totalUpload += (proc.upload_bytes || 0);
        groups[key].totalDownload += (proc.download_bytes || 0);
    });
    
    return Object.values(groups).sort((a, b) => b.processes.length - a.processes.length);
  }, [data.processes, filter]);

  // Fetch Icons
  useEffect(() => {
    if (!ipcRenderer) return;

    const fetchIcons = async () => {
        const newIcons = { ...icons };
        let changed = false;

        for (const group of groupedProcesses) {
            if (group.exe_path && !newIcons[group.exe_path]) {
                try {
                    const iconData = await ipcRenderer.invoke('get-app-icon', group.exe_path);
                    if (iconData) {
                        newIcons[group.exe_path] = iconData;
                        changed = true;
                    }
                } catch (e) {
                    // console.error("Failed to fetch icon", e);
                }
            }
        }

        if (changed) setIcons(newIcons);
    };

    fetchIcons();
  }, [groupedProcesses]);

  const toggleExpand = (key: string) => {
    const newSet = new Set(expandedApps);
    if (newSet.has(key)) newSet.delete(key);
    else newSet.add(key);
    setExpandedApps(newSet);
  };

  return (
    <div className="glass-panel rounded-xl overflow-hidden h-full flex flex-col">
      <div className="p-4 border-b border-white/5 flex gap-4 items-center shrink-0">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={16} />
            <input 
              type="text" 
              placeholder="Search processes..." 
              className="w-full bg-slate-900/50 border border-white/10 rounded-lg pl-10 pr-4 py-2 text-sm text-slate-200 focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/50 transition-all"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            />
          </div>
          <div className="text-xs text-slate-500">
              Running Processes: {data.stats.total_processes}
          </div>
      </div>

      <div className="overflow-auto flex-1">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-900/80 text-slate-400 uppercase text-xs sticky top-0 backdrop-blur-md z-10">
            <tr>
              <th className="px-4 py-4 font-semibold w-12"></th>
              <th className="px-4 py-4 font-semibold">Application</th>
              <th className="px-4 py-4 font-semibold">Instances</th>
              <th className="px-4 py-4 font-semibold">CPU</th>
              <th className="px-4 py-4 font-semibold">Memory</th>
              <th className="px-4 py-4 font-semibold">Upload</th>
              <th className="px-4 py-4 font-semibold">Download</th>
              <th className="px-4 py-4 font-semibold">Total Connections</th>
              <th className="px-4 py-4 font-semibold">Publisher</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {groupedProcesses.map((group) => {
                const key = group.exe_path || group.name;
                const isExpanded = expandedApps.has(key);
                const icon = icons[group.exe_path];
                
                // Fix: System processes are verified Microsoft
                const isSystem = group.name === 'System' || group.name === 'Registry';
                const displayPublisher = isSystem ? 'Microsoft Corporation' : group.publisher;
                const isVerified = !!displayPublisher;

                return (
                    <React.Fragment key={key}>
                        <tr 
                            className="hover:bg-white/5 transition-colors cursor-pointer group"
                            onClick={() => toggleExpand(key)}
                        >
                            <td className="px-4 py-3 text-slate-500">
                                {isExpanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                            </td>
                            <td className="px-4 py-3 font-medium text-slate-200 flex items-center gap-3">
                                {icon ? (
                                    <img src={icon} alt="" className="w-8 h-8 object-contain drop-shadow-md" />
                                ) : (
                                    <div className="w-8 h-8 min-w-[2rem] rounded-lg bg-slate-800 border border-white/5 flex items-center justify-center text-sm font-bold text-blue-400 shadow-inner">
                                        {group.name.substring(0, 1).toUpperCase()}
                                    </div>
                                )}
                                <div>
                                    <div className="text-base">{group.name}</div>
                                    <div className="text-xs text-slate-500 font-mono truncate max-w-[200px]" title={group.exe_path}>{group.exe_path}</div>
                                </div>
                            </td>
                            <td className="px-4 py-3 text-slate-300">
                                <span className="bg-slate-800 px-2 py-1 rounded text-xs border border-white/5">
                                    {group.processes.length}
                                </span>
                            </td>
                            <td className="px-4 py-3 text-slate-300 font-mono text-xs">
                                {group.totalCpu > 0.1 ? (
                                    <span className="text-amber-400">{group.totalCpu.toFixed(1)}%</span>
                                ) : (
                                    <span className="text-slate-600">0%</span>
                                )}
                            </td>
                            <td className="px-4 py-3 text-slate-300 font-mono text-xs">
                                {formatMemory(group.totalMemory)}
                            </td>
                            <td className="px-4 py-3 text-slate-300 font-mono text-xs">
                                {group.totalUpload > 0 ? (
                                    <span className="text-blue-400">{formatBytes(group.totalUpload)}/s</span>
                                ) : (
                                    <span className="text-slate-600">-</span>
                                )}
                            </td>
                            <td className="px-4 py-3 text-slate-300 font-mono text-xs">
                                {group.totalDownload > 0 ? (
                                    <span className="text-emerald-400">{formatBytes(group.totalDownload)}/s</span>
                                ) : (
                                    <span className="text-slate-600">-</span>
                                )}
                            </td>
                            <td className="px-4 py-3 text-slate-300">
                                {group.totalConnections > 0 ? (
                                    <span className="text-emerald-400 font-mono">{group.totalConnections}</span>
                                ) : (
                                    <span className="text-slate-600">-</span>
                                )}
                            </td>
                            <td className="px-4 py-3">
                                {isVerified ? (
                                    <div className="flex items-center gap-1.5 text-blue-400" title={displayPublisher}>
                                        <ShieldCheck size={12} className="shrink-0" /> 
                                        <span className="text-xs truncate max-w-[150px]">{displayPublisher}</span>
                                    </div>
                                ) : (
                                    <span className="text-xs text-slate-600 italic">Unverified</span>
                                )}
                            </td>
                        </tr>
                        {isExpanded && (
                            <tr className="bg-slate-900/30">
                                <td colSpan={9} className="p-0">
                                    <div className="border-y border-white/5 bg-black/20">
                                        <div className="px-12 py-4 grid grid-cols-2 gap-8 text-xs border-b border-white/5 bg-slate-900/20">
                                            <div>
                                                <div className="text-slate-500 uppercase tracking-wider font-semibold mb-1.5">Executable Path</div>
                                                <div className="font-mono text-slate-300 break-all select-all bg-black/20 p-2 rounded border border-white/5">
                                                    {group.exe_path || 'Path not available'}
                                                </div>
                                            </div>
                                            <div>
                                                <div className="text-slate-500 uppercase tracking-wider font-semibold mb-1.5">Publisher Verification</div>
                                                <div className="flex items-center gap-2">
                                                    {isVerified ? (
                                                        <div className="flex items-center gap-2 px-3 py-1.5 rounded bg-blue-500/10 border border-blue-500/20 text-blue-400 inline-flex">
                                                            <ShieldCheck size={14} />
                                                            <span className="font-medium">{displayPublisher}</span>
                                                            <span className="text-blue-500/50 text-[10px] ml-1 uppercase tracking-wider">Verified</span>
                                                        </div>
                                                    ) : (
                                                        <div className="text-slate-500 italic px-2">No digital signature found</div>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                        <table className="w-full text-xs text-slate-400">
                                            <thead className="bg-white/5">
                                                <tr>
                                                    <th className="px-4 py-2 pl-12">PID</th>
                                                    <th className="px-4 py-2">User</th>
                                                    <th className="px-4 py-2">CPU</th>
                                                    <th className="px-4 py-2">Memory</th>
                                                    <th className="px-4 py-2">Upload</th>
                                                    <th className="px-4 py-2">Download</th>
                                                    <th className="px-4 py-2">Started</th>
                                                    <th className="px-4 py-2">Connections</th>
                                                    <th className="px-4 py-2">Command Line</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {group.processes.map((proc) => {
                                                    const procConnections = data.connections.filter(c => c.pid === proc.pid);
                                                    return (
                                                        <React.Fragment key={proc.pid}>
                                                            <tr className="hover:bg-white/5">
                                                                <td className="px-4 py-2 pl-12 font-mono text-slate-300">{proc.pid}</td>
                                                                <td className="px-4 py-2">{proc.username}</td>
                                                                <td className="px-4 py-2 font-mono text-xs">
                                                                    {proc.cpu_percent > 0.1 ? (
                                                                        <span className="text-amber-400">{proc.cpu_percent.toFixed(1)}%</span>
                                                                    ) : (
                                                                        <span className="text-slate-600">0%</span>
                                                                    )}
                                                                </td>
                                                                <td className="px-4 py-2 font-mono text-xs">{formatMemory(proc.memory_usage)}</td>
                                                                <td className="px-4 py-2 font-mono text-xs">
                                                                    {proc.upload_bytes > 0 ? (
                                                                        <span className="text-blue-400">{formatBytes(proc.upload_bytes)}/s</span>
                                                                    ) : (
                                                                        <span className="text-slate-600">-</span>
                                                                    )}
                                                                </td>
                                                                <td className="px-4 py-2 font-mono text-xs">
                                                                    {proc.download_bytes > 0 ? (
                                                                        <span className="text-emerald-400">{formatBytes(proc.download_bytes)}/s</span>
                                                                    ) : (
                                                                        <span className="text-slate-600">-</span>
                                                                    )}
                                                                </td>
                                                                <td className="px-4 py-2">{new Date(proc.create_time * 1000).toLocaleTimeString()}</td>
                                                                <td className="px-4 py-2 font-mono">
                                                                    {proc.num_connections > 0 ? (
                                                                        <span className="text-emerald-400">{proc.num_connections}</span>
                                                                    ) : (
                                                                        <span className="text-slate-600">0</span>
                                                                    )}
                                                                </td>
                                                                <td className="px-4 py-2 font-mono truncate max-w-[200px] text-slate-500" title={proc.cmdline}>
                                                                    <div className="flex items-center gap-2">
                                                                        <Terminal size={10} />
                                                                        <span className="truncate">{proc.cmdline || '-'}</span>
                                                                    </div>
                                                                </td>
                                                            </tr>
                                                            {procConnections.length > 0 && (
                                                                <tr>
                                                                    <td colSpan={9} className="pl-12 pr-4 py-2 bg-slate-900/20">
                                                                        <div className="bg-slate-950/50 rounded border border-white/5 p-3">
                                                                            <div className="text-[10px] uppercase tracking-wider font-semibold text-slate-500 mb-2 flex items-center gap-2">
                                                                                <div className="w-1.5 h-1.5 rounded-full bg-emerald-500"></div>
                                                                                Active Connections ({procConnections.length})
                                                                            </div>
                                                                            <table className="w-full text-xs">
                                                                                <thead>
                                                                                    <tr className="text-slate-500 text-left border-b border-white/5">
                                                                                        <th className="pb-2 font-medium">Remote Host</th>
                                                                                        <th className="pb-2 font-medium">Port</th>
                                                                                        <th className="pb-2 font-medium">Protocol</th>
                                                                                        <th className="pb-2 font-medium">State</th>
                                                                                    </tr>
                                                                                </thead>
                                                                                <tbody className="font-mono text-slate-300">
                                                                                    {procConnections.map((c, i) => (
                                                                                        <tr key={i} className="border-b border-white/5 last:border-0">
                                                                                            <td className="py-1.5">
                                                                                                <div className="flex flex-col">
                                                                                                    <IPDetails ip={c.remote_ip} fallbackHostname={c.hostname} />
                                                                                                </div>
                                                                                            </td>
                                                                                            <td className="py-1.5">{c.remote_port}</td>
                                                                                            <td className="py-1.5">{c.protocol}</td>
                                                                                            <td className="py-1.5 text-slate-400">{c.status}</td>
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
  );
};
