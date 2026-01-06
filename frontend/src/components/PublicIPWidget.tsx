import React, { useState, useEffect } from 'react';
import { Globe, MapPin, Building, RefreshCw, Wifi } from 'lucide-react';
import * as Flags from 'country-flag-icons/react/3x2';

// Safe electron import
const ipcRenderer = (window as any).require ? (window as any).require('electron').ipcRenderer : null;

interface IPInfo {
  ip: string;
  country_name: string;
  country_code2: string;
  isp: string;
  response_code: string;
}

const getFlag = (code: string) => {
    if (!code || code === 'LOC') return null;
    const FlagComponent = (Flags as any)[code];
    return FlagComponent ? <FlagComponent className="w-8 h-6 rounded shadow-sm" /> : null;
};

export const PublicIPWidget = () => {
    const [info, setInfo] = useState<IPInfo | null>(null);
    const [loading, setLoading] = useState(false);
    const [retryCount, setRetryCount] = useState(0);

    const fetchData = async () => {
        setLoading(true);
        try {
            let ip = '';
            
            // 1. Get Public IP
            if (ipcRenderer) {
                const ipData = await ipcRenderer.invoke('fetch-public-ip');
                if (ipData && ipData.ip) ip = ipData.ip;
            } else {
                const ipRes = await fetch('https://api.ipify.org?format=json');
                const ipJson = await ipRes.json();
                ip = ipJson.ip;
            }

            if (!ip) throw new Error("Could not determine public IP");

            // 2. Get Location Info
            let data;
            if (ipcRenderer) {
                data = await ipcRenderer.invoke('fetch-ip-info', ip);
            } else {
                const res = await fetch(`https://api.iplocation.net/?ip=${ip}`);
                data = await res.json();
            }

            if (data && data.response_code === '200') {
                setInfo(data);
            }
        } catch (error) {
            console.error("Failed to fetch public IP info", error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, [retryCount]);

    return (
        <div className="glass-panel rounded-xl p-6 h-48 flex flex-col shrink-0 relative overflow-hidden group">
            <div className="flex justify-between items-start mb-4 relative z-10">
                <h3 className="text-sm font-semibold text-slate-300 uppercase tracking-wider flex items-center gap-2">
                    <Globe size={16} className="text-cyan-400"/> Public IP
                </h3>
                <button 
                    onClick={() => setRetryCount(c => c + 1)}
                    className="p-1.5 rounded-lg hover:bg-white/5 text-slate-500 hover:text-cyan-400 transition-colors"
                    title="Refresh Public IP"
                    disabled={loading}
                >
                    <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
                </button>
            </div>

            <div className="flex-1 flex flex-col justify-center relative z-10">
                {loading && !info ? (
                     <div className="flex flex-col items-center gap-3 text-slate-500">
                        <div className="w-5 h-5 border-2 border-cyan-500/30 border-t-cyan-500 rounded-full animate-spin"></div>
                        <span className="text-xs font-medium tracking-wide">LOCATING...</span>
                     </div>
                ) : info ? (
                    <div className="flex flex-col gap-4">
                        {/* Top Row: Flag & IP */}
                        <div className="flex items-center gap-4">
                            <div className="shrink-0 w-12 h-9 bg-slate-800 rounded-md overflow-hidden shadow-sm ring-1 ring-white/10 relative">
                                {getFlag(info.country_code2) || (
                                    <div className="w-full h-full flex items-center justify-center bg-slate-900">
                                        <Globe size={18} className="text-slate-600" />
                                    </div>
                                )}
                            </div>
                            <div className="flex flex-col">
                                <span className="text-[10px] uppercase tracking-wider text-cyan-400 font-bold mb-0.5">Your Public Address</span>
                                <div className="text-xl font-bold text-white font-mono tracking-tight leading-none filter drop-shadow-[0_0_8px_rgba(6,182,212,0.3)]">
                                    {info.ip}
                                </div>
                            </div>
                        </div>

                        {/* Bottom Row: Details */}
                        <div className="flex flex-col gap-2.5 pl-1 mt-1">
                            <div className="flex items-start gap-3 group/item">
                                <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)] shrink-0 mt-1.5"></div>
                                <div className="flex flex-col">
                                    <span className="text-[10px] text-slate-500 uppercase tracking-wider font-bold leading-none mb-0.5">Country</span>
                                    <span className="text-xs text-slate-200 font-medium truncate">
                                        {info.country_name}
                                    </span>
                                </div>
                            </div>
                            <div className="flex items-start gap-3 group/item">
                                <div className="w-1.5 h-1.5 rounded-full bg-purple-500 shadow-[0_0_8px_rgba(168,85,247,0.5)] shrink-0 mt-1.5"></div>
                                <div className="flex flex-col">
                                    <span className="text-[10px] text-slate-500 uppercase tracking-wider font-bold leading-none mb-0.5">Provider</span>
                                    <span className="text-xs text-slate-300 truncate max-w-[200px]" title={info.isp}>
                                        {info.isp}
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>
                ) : (
                    <div className="text-center text-slate-500 text-xs py-2 bg-slate-950/30 rounded-lg border border-dashed border-slate-800">
                        <span>Connection failed.</span>
                        <button onClick={fetchData} className="text-cyan-400 hover:text-cyan-300 hover:underline ml-1.5 font-medium transition-colors">Retry</button>
                    </div>
                )}
            </div>

            {/* Background Decoration */}
            <div className="absolute -right-6 -bottom-6 text-cyan-500/5 rotate-[-15deg] pointer-events-none">
                <Globe size={180} />
            </div>
        </div>
    );
};
