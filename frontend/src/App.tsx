import { useState } from 'react';
import { useNetworkMonitor } from './ws/client';
import { Dashboard } from './pages/Dashboard';
import { Processes } from './pages/Processes';
import { Countries } from './pages/Countries';
import { Alerts } from './pages/Alerts';
import { TitleBar } from './components/TitleBar';
import { Activity, Globe, ShieldAlert, Cpu, Wifi } from 'lucide-react';

function App() {
  const { data, isConnected } = useNetworkMonitor();
  const [activeTab, setActiveTab] = useState('dashboard');

  const renderContent = () => {
    if (!data && !isConnected) {
        return (
          <div className="flex flex-col items-center justify-center h-full w-full">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mb-4"></div>
            <p className="text-slate-400">Connecting to NetWatch Backend...</p>
          </div>
        );
    }
    
    if (!data) return <div className="p-8 text-slate-400 text-center">Waiting for data stream...</div>;
    
    switch (activeTab) {
      case 'dashboard': return <Dashboard data={data} />;
      case 'processes': return <Processes data={data} />;
      case 'countries': return <Countries data={data} />;
      case 'alerts': return <Alerts data={data} />;
      default: return <Dashboard data={data} />;
    }
  };

  return (
    <div className="flex flex-col h-screen bg-slate-900 text-slate-100 overflow-hidden font-sans selection:bg-blue-500/30">
      <TitleBar />
      
      <div className="flex-1 flex overflow-hidden relative">
        {/* Sidebar */}
        <div className="w-20 flex flex-col items-center py-6 bg-slate-950/50 border-r border-white/5 backdrop-blur-xl z-20">
            <div className="mb-8 p-3 bg-blue-600/20 text-blue-400 rounded-xl border border-blue-500/20 shadow-[0_0_15px_rgba(59,130,246,0.3)]">
            <Wifi size={28} />
            </div>
            
            <nav className="flex flex-col gap-6 w-full items-center">
            <NavItem icon={<Activity size={24} />} label="Live" active={activeTab === 'dashboard'} onClick={() => setActiveTab('dashboard')} />
            <NavItem icon={<Cpu size={24} />} label="Apps" active={activeTab === 'processes'} onClick={() => setActiveTab('processes')} />
            <NavItem icon={<Globe size={24} />} label="Map" active={activeTab === 'countries'} onClick={() => setActiveTab('countries')} />
            <NavItem icon={<ShieldAlert size={24} />} label="Alerts" active={activeTab === 'alerts'} onClick={() => setActiveTab('alerts')} />
            </nav>

            <div className="mt-auto flex flex-col items-center gap-2">
            <div className={`w-2 h-2 rounded-full shadow-[0_0_8px_currentColor] ${isConnected ? 'bg-emerald-500 text-emerald-500' : 'bg-rose-500 text-rose-500'}`} title={isConnected ? "Connected" : "Disconnected"}></div>
            </div>
        </div>

        {/* Main Content */}
        <div className="flex-1 flex flex-col overflow-hidden relative">
            {/* Background Gradient Mesh */}
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-blue-900/20 via-slate-900 to-slate-900 pointer-events-none z-0"></div>
            
            {data && (
                <header className="h-16 glass-header flex items-center px-8 justify-between z-10 shrink-0">
                <div>
                    <h1 className="text-xl font-bold tracking-tight text-white capitalize">{activeTab === 'dashboard' ? 'Network Overview' : activeTab}</h1>
                    <p className="text-xs text-slate-400 mt-0.5">Real-time Monitoring</p>
                </div>
                <div className="flex items-center gap-6 text-sm">
                    <div className="flex flex-col items-end">
                    <span className="text-slate-400 text-xs uppercase tracking-wider">Connections</span>
                    <span className="font-mono text-emerald-400 font-medium">{data?.stats.total_connections || 0}</span>
                    </div>
                    <div className="h-8 w-px bg-white/10"></div>
                    <div className="flex flex-col items-end">
                    <span className="text-slate-400 text-xs uppercase tracking-wider">Processes</span>
                    <span className="font-mono text-blue-400 font-medium">{data?.stats.total_processes || 0}</span>
                    </div>
                </div>
                </header>
            )}
            
            <main className="flex-1 overflow-auto p-6 z-10 scroll-smooth">
            <div className="max-w-7xl mx-auto h-full">
                {renderContent()}
            </div>
            </main>
        </div>
      </div>
    </div>
  );
}

const NavItem = ({ icon, label, active, onClick }: any) => (
  <button 
    onClick={onClick}
    className={`group relative p-3 rounded-xl transition-all duration-300 ${
      active 
        ? 'bg-blue-600/20 text-blue-400 shadow-[0_0_15px_rgba(59,130,246,0.2)]' 
        : 'text-slate-500 hover:text-slate-200 hover:bg-white/5'
    }`}
  >
    {icon}
    <span className="absolute left-14 bg-slate-800 text-white text-xs px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap border border-white/10 z-50">
      {label}
    </span>
    {active && <div className="absolute left-0 top-1/2 -translate-y-1/2 -translate-x-full w-1 h-8 bg-blue-500 rounded-r-full"></div>}
  </button>
);

export default App;
