import React from 'react';
import { Radio, FileAudio, FileText, Settings, Activity, Brain } from 'lucide-react';

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

const Sidebar: React.FC<SidebarProps> = ({ activeTab, setActiveTab }) => {
  const menuItems = [
    { id: 'ingest', label: 'INGEST', icon: <Radio size={20} /> },
    { id: 'transcribe', label: 'INTELLIGENCE', icon: <Brain size={20} /> },
    { id: 'results', label: 'RESULTS', icon: <FileText size={20} /> },
    { id: 'logs', label: 'SYSTEM LOGS', icon: <Activity size={20} /> },
  ];

  return (
    <div className="w-64 bg-ops-panel border-r border-ops-border flex flex-col h-full">
      <div className="p-6 border-b border-ops-border">
        <h1 className="text-xl font-mono font-bold text-white tracking-tighter flex items-center gap-2">
          <div className="w-3 h-3 bg-ops-accent rounded-full animate-pulse"></div>
          OPS_COCKPIT
        </h1>
        <p className="text-xs text-ops-text-dim mt-1 font-mono">v2.2.0 // ONLINE</p>
      </div>

      <nav className="flex-1 p-4 space-y-2">
        {menuItems.map((item) => (
          <button
            key={item.id}
            onClick={() => setActiveTab(item.id)}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-md text-sm font-mono transition-all duration-200 ${
              activeTab === item.id
                ? 'bg-ops-accent-dim text-ops-accent border border-ops-accent/20'
                : 'text-ops-text-dim hover:text-white hover:bg-white/5'
            }`}
          >
            {item.icon}
            {item.label}
          </button>
        ))}
      </nav>

      <div className="p-4 border-t border-ops-border">
        <div className="flex items-center gap-3 text-ops-text-dim text-xs font-mono">
          <Settings size={14} />
          <span>SYS CONFIG</span>
        </div>
      </div>
    </div>
  );
};

export default Sidebar;