import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Globe, Server, Activity, MapPin, Building, Flag } from 'lucide-react';
import * as Flags from 'country-flag-icons/react/3x2';

// Safe electron import
const ipcRenderer = (window as any).require ? (window as any).require('electron').ipcRenderer : null;

interface IPInfo {
  ip: string;
  country_name: string;
  country_code2: string;
  isp: string;
  response_code: string;
  response_message: string;
}

const getFlag = (code: string) => {
    if (!code || code === 'LOC') return null;
    const FlagComponent = (Flags as any)[code];
    return FlagComponent ? <FlagComponent className="w-5 h-4 rounded shadow-sm" /> : null;
};

interface IPDetailsProps {
    ip: string;
    className?: string;
    fallbackHostname?: string;
}

export const IPDetails: React.FC<IPDetailsProps> = ({ ip, className = "", fallbackHostname }) => {
    const [info, setInfo] = useState<IPInfo | null>(null);
    const [loading, setLoading] = useState(false);
    const [showPopup, setShowPopup] = useState(false);
    const [position, setPosition] = useState({ x: 0, y: 0 });
    const triggerRef = useRef<HTMLSpanElement>(null);

    // Cache to prevent spamming the API
    const fetchInfo = async () => {
        if (info || loading) return;
        setLoading(true);
        try {
            // Use Electron to fetch to avoid CORS if needed, or fallback to fetch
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
            console.error("Failed to fetch IP info", error);
        } finally {
            setLoading(false);
        }
    };

    const handleMouseEnter = (e: React.MouseEvent) => {
        const rect = triggerRef.current?.getBoundingClientRect();
        if (rect) {
            // PORTAL POSITIONING STRATEGY
            // Since we use createPortal, we can trust (x, y) to be viewport coordinates.
            
            let x = rect.left;
            // Default "Above": Top of popup should be at (rect.top - 12) - height
            // We use transform translateY(-100%) to handle the height dynamically.
            let y = rect.top - 12;
            let placementClass = "origin-bottom-left"; // For animation
            let isTop = true;

            // 1. Check Vertical Overflow (Top Edge)
            // If the popup would go off the top (rect.top < ~200px), flip to below.
            if (rect.top < 200) {
                y = rect.bottom + 12;
                isTop = false;
                placementClass = "origin-top-left";
            }

            // 2. Check Horizontal Overflow (Right Edge)
            // If text is too far right, shift popup left.
            const w = window.innerWidth;
            if (x > w - 280) { // 280px approx width of popup
                x = w - 280 - 20; // 20px padding from right edge
                placementClass = isTop ? "origin-bottom-right" : "origin-top-right";
            }
            
            setPosition({ x, y });
            setPortalState({ isTop, placementClass });
        }
        setShowPopup(true);
        fetchInfo();
    };

    const handleMouseLeave = () => {
        setShowPopup(false);
    };

    // State for placement logic that needs to persist during the hover session
    const [portalState, setPortalState] = useState({ isTop: true, placementClass: "origin-bottom-left" });

    // Popup Content to be portaled
    const popupContent = showPopup && (
        <div 
            className={`fixed z-[9999] bg-[#0f172a]/95 border border-blue-500/20 rounded-xl shadow-[0_10px_40px_-10px_rgba(0,0,0,0.5)] p-4 w-64 backdrop-blur-xl animate-in fade-in zoom-in-95 duration-200 ${portalState.placementClass}`}
            style={{
                left: `${position.x}px`,
                top: `${position.y}px`,
                transform: portalState.isTop ? 'translateY(-100%)' : 'none',
                pointerEvents: 'none'
            }}
        >
            <div className="flex items-center justify-between mb-3 pb-2 border-b border-white/5">
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">IP Information</span>
                {info && getFlag(info.country_code2)}
            </div>
            
            {loading ? (
                <div className="flex justify-center py-4">
                    <div className="w-5 h-5 border-2 border-blue-500/30 border-t-blue-500 rounded-full animate-spin"></div>
                </div>
            ) : info ? (
                <div className="space-y-2.5">
                    <div className="flex gap-2.5">
                        <Globe size={14} className="text-blue-400 shrink-0 mt-0.5" />
                        <div>
                            <div className="text-[10px] text-slate-500 uppercase">IP Address</div>
                            <div className="text-sm font-mono text-slate-200">{info.ip}</div>
                        </div>
                    </div>

                    <div className="flex gap-2.5">
                        <MapPin size={14} className="text-emerald-400 shrink-0 mt-0.5" />
                        <div>
                            <div className="text-[10px] text-slate-500 uppercase">Location</div>
                            <div className="text-xs text-slate-200">{info.country_name} ({info.country_code2})</div>
                        </div>
                    </div>

                    <div className="flex gap-2.5">
                        <Building size={14} className="text-purple-400 shrink-0 mt-0.5" />
                        <div>
                            <div className="text-[10px] text-slate-500 uppercase">Provider (ISP)</div>
                            <div className="text-xs text-slate-200">{info.isp}</div>
                        </div>
                    </div>
                    
                    {fallbackHostname && fallbackHostname !== ip && (
                        <div className="flex gap-2.5">
                            <Server size={14} className="text-amber-400 shrink-0 mt-0.5" />
                            <div>
                                <div className="text-[10px] text-slate-500 uppercase">Hostname</div>
                                <div className="text-xs text-slate-200/80 break-all">{fallbackHostname}</div>
                            </div>
                        </div>
                    )}
                </div>
            ) : (
                <div className="text-xs text-slate-500 text-center py-2">Info unavailable</div>
            )}
        </div>
    );

    return (
        <>
            <span 
                ref={triggerRef}
                className={`cursor-pointer text-blue-400 underline decoration-blue-400/30 hover:decoration-blue-400 hover:text-blue-300 transition-all relative select-text ${className}`}
                onMouseEnter={handleMouseEnter}
                onMouseLeave={handleMouseLeave}
            >
                {ip}
            </span>
            {createPortal(popupContent, document.body)}
        </>
    );
};
