import { SnapshotPayload } from '../ws/types';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { AlertTriangle, Map as MapIcon } from 'lucide-react';
import { WorldMap } from '../components/WorldMap';
import * as Flags from 'country-flag-icons/react/3x2';

export const Countries = ({ data }: { data: SnapshotPayload }) => {
  const chartData = Object.entries(data.stats.top_countries)
    .map(([name, count]) => {
        // Find a connection with this country name to get the code (inefficient but works for MVP)
        const conn = data.connections.find(c => c.country === name);
        return { name, count, code: conn?.country_code || '' };
    })
    .sort((a, b) => b.count - a.count);

  const hasGeoData = chartData.length > 0 && !chartData.every(c => c.name === 'Unknown' || c.name === 'Local');

  const getFlag = (code: string) => {
    if (!code || code === 'LOC') return null;
    const FlagComponent = (Flags as any)[code];
    return FlagComponent ? <FlagComponent className="w-5 h-3.5 rounded-sm shadow-sm" /> : null;
  };

  return (
    <div className="space-y-6 pb-6">
      {!hasGeoData && (
        <div className="bg-amber-500/10 border border-amber-500/20 p-4 rounded-xl flex items-center gap-3 text-amber-200 shrink-0">
            <AlertTriangle size={20} />
            <div>
                <p className="font-medium">GeoIP Database Missing or Incomplete</p>
                <p className="text-sm opacity-80">To see country data, please download <code>GeoLite2-City.mmdb</code> (for map) or <code>GeoLite2-Country.mmdb</code> and place it in the <code>backend/data/</code> folder.</p>
            </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 h-[500px] shrink-0">
        {/* Map */}
        <div className="glass-panel p-1 rounded-xl flex flex-col relative overflow-hidden group">
            <div className="absolute top-4 left-4 z-10 bg-slate-900/50 backdrop-blur px-3 py-1 rounded-full text-xs font-medium text-slate-300 border border-white/10 flex items-center gap-2 shadow-lg">
                <MapIcon size={12} className="text-blue-400" /> Live Global Traffic
            </div>
            <WorldMap connections={data.connections} />
        </div>

        {/* Chart */}
        <div className="glass-panel p-6 rounded-xl flex flex-col">
            <h3 className="text-sm font-semibold text-slate-300 uppercase tracking-wider mb-6">Top Countries</h3>
            <div className="flex-1 min-h-0">
                <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} layout="vertical" margin={{ left: 40 }}>
                    <XAxis type="number" stroke="#64748b" fontSize={12} tickLine={false} axisLine={false} />
                    <YAxis type="category" dataKey="name" stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} width={100} />
                    <Tooltip 
                    cursor={{fill: 'rgba(255,255,255,0.05)'}}
                    contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', color: '#f3f4f6', borderRadius: '8px' }}
                    itemStyle={{ color: '#f3f4f6' }}
                    />
                    <Bar dataKey="count" radius={[0, 4, 4, 0]} barSize={20}>
                        {chartData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.name === 'Local' ? '#10b981' : entry.name === 'Unknown' ? '#64748b' : '#3b82f6'} />
                        ))}
                    </Bar>
                </BarChart>
                </ResponsiveContainer>
            </div>
        </div>
      </div>

      <div className="glass-panel rounded-xl overflow-hidden">
        <div className="">
            <table className="w-full text-left text-sm">
            <thead className="bg-slate-900/80 text-slate-400 uppercase text-xs z-10">
                <tr>
                <th className="px-6 py-4 font-semibold">Country</th>
                <th className="px-6 py-4 font-semibold">Active Connections</th>
                <th className="px-6 py-4 font-semibold">Status</th>
                </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
                {chartData.map((c) => (
                <tr key={c.name} className="hover:bg-white/5 transition-colors">
                    <td className="px-6 py-3 font-medium text-slate-200 flex items-center gap-3">
                        {getFlag(c.code) || <span className={`w-5 h-3.5 rounded-sm ${c.name === 'Local' ? 'bg-emerald-500' : 'bg-slate-600'}`}></span>}
                        {c.name}
                    </td>
                    <td className="px-6 py-3 text-slate-300 font-mono">{c.count}</td>
                    <td className="px-6 py-3">
                        <div className="w-full bg-slate-800 rounded-full h-1.5 max-w-[100px]">
                            <div className="bg-blue-500 h-1.5 rounded-full" style={{ width: `${(c.count / Math.max(...chartData.map(d => d.count))) * 100}%` }}></div>
                        </div>
                    </td>
                </tr>
                ))}
            </tbody>
            </table>
        </div>
      </div>
    </div>
  );
};
