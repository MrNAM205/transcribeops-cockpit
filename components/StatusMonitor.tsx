import React, { useEffect, useRef } from 'react';
import { LogEntry } from '../types';

interface StatusMonitorProps {
  logs: LogEntry[];
}

const StatusMonitor: React.FC<StatusMonitorProps> = ({ logs }) => {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [logs]);

  return (
    <div className="h-full flex flex-col p-8 bg-ops-dark/50">
      <h2 className="text-xl font-mono text-white mb-4 border-b border-ops-border pb-2">SYSTEM_LOGS</h2>
      <div 
        ref={scrollRef}
        className="flex-1 overflow-y-auto font-mono text-xs space-y-1 bg-black p-4 border border-ops-border rounded"
      >
        {logs.length === 0 && <div className="text-ops-text-dim italic">System initialized. Waiting for events...</div>}
        {logs.map((log) => (
          <div key={log.id} className="flex gap-3">
            <span className="text-ops-text-dim shrink-0">[{new Date(log.timestamp).toLocaleTimeString()}]</span>
            <span className={`${
              log.type === 'error' ? 'text-red-500' :
              log.type === 'warning' ? 'text-amber-500' :
              log.type === 'success' ? 'text-ops-accent' :
              'text-blue-400'
            }`}>
              {log.type.toUpperCase()}
            </span>
            <span className="text-gray-300">{log.message}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

export default StatusMonitor;