import React from 'react';
import { InterfaceStats } from '../ws/types';
import { ArrowDown, ArrowUp, Wifi, Network } from 'lucide-react';

interface InterfaceTableProps {
  interfaces: InterfaceStats[];
}

const formatBytes = (bytes: number) => {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
};

const InterfaceTable: React.FC<InterfaceTableProps> = ({ interfaces }) => {
  return (
    <div className="glass-panel rounded-xl p-6 flex flex-col h-full">
      <h3 className="text-sm font-semibold text-slate-300 uppercase tracking-wider mb-4 flex items-center gap-2">
        <Network size={16} className="text-cyan-400"/> Network Interfaces
      </h3>
      <div className="overflow-y-auto flex-1 pr-2">
        <table className="w-full text-left text-sm text-slate-400">
          <thead className="text-xs uppercase bg-slate-800/50 text-slate-300 sticky top-0">
            <tr>
              <th className="px-4 py-2 rounded-l-lg">Interface</th>
              <th className="px-4 py-2">Download</th>
              <th className="px-4 py-2 rounded-r-lg">Upload</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-700/50">
            {interfaces.map((iface) => (
              <tr key={iface.name} className="hover:bg-slate-800/30 transition-colors">
                <td className="px-4 py-3 font-medium text-slate-200 flex items-center gap-2">
                  <Wifi size={14} className="text-slate-500" />
                  {iface.name}
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-col">
                    <span className="text-emerald-400 flex items-center gap-1">
                      <ArrowDown size={12} /> {formatBytes(iface.download_speed)}/s
                    </span>
                    <span className="text-xs text-slate-500">{formatBytes(iface.bytes_recv)} total</span>
                  </div>
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-col">
                    <span className="text-blue-400 flex items-center gap-1">
                      <ArrowUp size={12} /> {formatBytes(iface.upload_speed)}/s
                    </span>
                    <span className="text-xs text-slate-500">{formatBytes(iface.bytes_sent)} total</span>
                  </div>
                </td>
              </tr>
            ))}
            {interfaces.length === 0 && (
                <tr>
                    <td colSpan={3} className="px-4 py-8 text-center text-slate-500">
                        No active interfaces found.
                    </td>
                </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default InterfaceTable;
