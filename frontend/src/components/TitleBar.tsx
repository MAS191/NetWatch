import { useState } from 'react';
import { Minus, Square, X, Activity } from 'lucide-react';

// Safe electron import
const ipcRenderer = (window as any).require ? (window as any).require('electron').ipcRenderer : null;

export const TitleBar = () => {
  const [isMaximized, setIsMaximized] = useState(false);

  const handleMinimize = () => ipcRenderer?.send('window-minimize');
  const handleMaximize = () => {
    ipcRenderer?.send('window-maximize');
    setIsMaximized(!isMaximized);
  };
  const handleClose = () => ipcRenderer?.send('window-close');

  return (
    <div className="h-10 bg-slate-950 flex items-center justify-between select-none border-b border-white/5 shrink-0 z-50">
      {/* Draggable Area */}
      <div className="flex-1 h-full flex items-center px-4 gap-3" style={{ WebkitAppRegion: 'drag' } as any}>
        <div className="text-blue-500">
            <Activity size={16} />
        </div>
        <span className="text-xs font-medium text-slate-400 tracking-wide">NETWATCH</span>
      </div>

      {/* Window Controls (Non-draggable) */}
      <div className="flex h-full" style={{ WebkitAppRegion: 'no-drag' } as any}>
        <button 
          onClick={handleMinimize}
          className="w-12 h-full flex items-center justify-center text-slate-400 hover:bg-white/5 hover:text-white transition-colors focus:outline-none"
        >
          <Minus size={16} />
        </button>
        <button 
          onClick={handleMaximize}
          className="w-12 h-full flex items-center justify-center text-slate-400 hover:bg-white/5 hover:text-white transition-colors focus:outline-none"
        >
          <Square size={14} />
        </button>
        <button 
          onClick={handleClose}
          className="w-12 h-full flex items-center justify-center text-slate-400 hover:bg-rose-500 hover:text-white transition-colors focus:outline-none"
        >
          <X size={16} />
        </button>
      </div>
    </div>
  );
};
