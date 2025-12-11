import React, { useState, useEffect } from 'react';
import Sidebar from './components/Sidebar';
import IngestPanel from './components/IngestPanel';
import TranscriptionPanel from './components/TranscriptionPanel';
import StatusMonitor from './components/StatusMonitor';
import { AppState, MediaFile, LogEntry, TranscriptionResult } from './types';
import { v4 as uuidv4 } from 'uuid'; // Standard practice would use uuid, but for no-deps pure code I'll generate a random string manually if needed, but here I'll assume standard environment or simple random.

const generateId = () => Math.random().toString(36).substr(2, 9);

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState('ingest');
  const [appState, setAppState] = useState<AppState>(AppState.IDLE);
  const [mediaFile, setMediaFile] = useState<MediaFile | null>(null);
  const [transcriptionResult, setTranscriptionResult] = useState<TranscriptionResult | null>(null);
  const [logs, setLogs] = useState<LogEntry[]>([]);

  const addLog = (message: string, type: 'info' | 'success' | 'warning' | 'error' = 'info') => {
    const entry: LogEntry = {
      id: generateId(),
      timestamp: new Date().toISOString(),
      message,
      type
    };
    setLogs(prev => [...prev, entry]);
  };

  useEffect(() => {
    addLog("System initialized. Kernel v1.0.4 loaded.", 'info');
    if (!process.env.API_KEY) {
       addLog("CRITICAL: API_KEY is missing from environment. Inference features will fail.", 'error');
    } else {
       addLog("Gemini API connection ready.", 'success');
    }
  }, []);

  // Auto-switch tabs based on state
  useEffect(() => {
    if (appState === AppState.FILE_READY && activeTab === 'ingest') {
      setTimeout(() => setActiveTab('transcribe'), 800);
    }
    if (appState === AppState.COMPLETED && activeTab === 'transcribe') {
      // Stay on transcribe to show results, user can click results tab if they want log view or history
    }
  }, [appState, activeTab]);

  const renderContent = () => {
    switch (activeTab) {
      case 'ingest':
        return <IngestPanel setMediaFile={setMediaFile} setAppState={setAppState} addLog={addLog} />;
      case 'transcribe':
      case 'results': // Combining view for simplicity in this demo
        return (
          <TranscriptionPanel 
            mediaFile={mediaFile} 
            setAppState={setAppState} 
            appState={appState} 
            addLog={addLog}
            setTranscriptionResult={setTranscriptionResult}
            transcriptionResult={transcriptionResult}
          />
        );
      case 'logs':
        return <StatusMonitor logs={logs} />;
      default:
        return <IngestPanel setMediaFile={setMediaFile} setAppState={setAppState} addLog={addLog} />;
    }
  };

  return (
    <div className="flex h-screen w-screen bg-ops-dark overflow-hidden font-sans text-ops-text selection:bg-ops-accent selection:text-ops-dark">
      <Sidebar activeTab={activeTab} setActiveTab={setActiveTab} />
      
      <main className="flex-1 flex flex-col relative">
        {/* Top Status Bar */}
        <div className="h-12 bg-ops-dark border-b border-ops-border flex items-center justify-between px-6">
           <div className="flex items-center gap-4 text-xs font-mono">
             <span className="text-ops-text-dim">STATUS:</span>
             <span className={`${appState === AppState.ERROR ? 'text-red-500' : 'text-ops-accent'}`}>
               {appState}
             </span>
           </div>
           <div className="text-xs font-mono text-ops-text-dim">
             MEM: {mediaFile ? formatMemoryUsage(mediaFile.file.size) : '0MB'} / BUFFER
           </div>
        </div>

        <div className="flex-1 overflow-hidden relative">
          {renderContent()}
        </div>
      </main>
    </div>
  );
};

// Simple helper for display
const formatMemoryUsage = (bytes: number) => {
  return (bytes / (1024 * 1024)).toFixed(1) + 'MB';
};

export default App;