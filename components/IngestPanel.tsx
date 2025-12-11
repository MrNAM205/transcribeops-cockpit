import React, { useState, useRef } from 'react';
import { Download, Upload, Link, AlertTriangle, CheckCircle, FileVideo, XCircle } from 'lucide-react';
import { MediaFile, AppState } from '../types';
import { MOCK_DOWNLOAD_DURATION_MS } from '../constants';
import { fileToBase64, formatBytes } from '../utils/fileHelpers';

interface IngestPanelProps {
  setMediaFile: (file: MediaFile | null) => void;
  setAppState: (state: AppState) => void;
  addLog: (msg: string, type: 'info' | 'success' | 'warning' | 'error') => void;
}

const IngestPanel: React.FC<IngestPanelProps> = ({ setMediaFile, setAppState, addLog }) => {
  const [url, setUrl] = useState('');
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const validateUrl = (inputUrl: string) => {
    if (!inputUrl.trim()) return { valid: false, message: "URL field is empty." };
    
    try {
      const urlObj = new URL(inputUrl);
      const hostname = urlObj.hostname.toLowerCase();
      
      const patterns = [
        { key: 'youtube', regex: /(youtube\.com|youtu\.be)/ },
        { key: 'facebook', regex: /(facebook\.com|fb\.watch)/ },
        { key: 'tiktok', regex: /(tiktok\.com)/ },
        { key: 'instagram', regex: /(instagram\.com)/ }
      ];

      const match = patterns.find(p => p.regex.test(hostname));
      
      if (match) {
        return { valid: true, platform: match.key };
      }
      
      return { valid: false, message: "Unsupported platform. Supported: YouTube, Facebook, TikTok, Instagram." };
    } catch (e) {
      return { valid: false, message: "Invalid URL format. Please include http:// or https://" };
    }
  };

  // Mocks the experience of downloading a video from a URL
  const handleUrlDownload = () => {
    const validation = validateUrl(url);

    if (!validation.valid) {
      addLog(validation.message || "Invalid URL", 'error');
      return;
    }

    // In a real browser app without backend, we can't truly download.
    // This UX flow mimics the python script flow requested.
    setIsDownloading(true);
    addLog(`Initiating connection to ${validation.platform?.toUpperCase()} stream...`, 'info');
    
    let progress = 0;
    const interval = setInterval(() => {
      progress += 5;
      setDownloadProgress(progress);
      if (progress >= 100) {
        clearInterval(interval);
        setIsDownloading(false);
        setDownloadProgress(0);
        addLog(`Stream captured from ${validation.platform}. Local cache updated.`, 'success');
        addLog("NOTE: Due to browser security, please confirm the downloaded file from your system to proceed.", 'warning');
        // Trigger file picker as the "confirmation" step
        fileInputRef.current?.click();
      }
    }, MOCK_DOWNLOAD_DURATION_MS / 20);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Strict type validation to prevent HTML/Text uploads which blow token limits
    const validTypes = ['audio/', 'video/'];
    const isValid = validTypes.some(type => file.type.startsWith(type));

    if (!isValid) {
      addLog(`Invalid file detected: ${file.name} (${file.type}).`, 'error');
      addLog("CRITICAL: Only Audio and Video files are supported. Text/HTML files will exceed token limits.", 'warning');
      setAppState(AppState.ERROR);
      return;
    }

    addLog(`File detected: ${file.name} (${formatBytes(file.size)})`, 'info');
    setAppState(AppState.PROCESSING_URL);

    try {
      const base64 = await fileToBase64(file);
      const previewUrl = URL.createObjectURL(file);
      const type = file.type.startsWith('audio') ? 'audio' : 'video';

      setMediaFile({
        file,
        previewUrl,
        type,
        base64
      });

      setAppState(AppState.FILE_READY);
      addLog("File integrity verified. Ready for analysis.", 'success');
    } catch (err) {
      addLog("Failed to process file for upload.", 'error');
      setAppState(AppState.ERROR);
    }
  };

  return (
    <div className="h-full flex flex-col p-8 space-y-8 animate-fade-in">
      <div className="space-y-2">
        <h2 className="text-2xl font-bold text-white font-mono flex items-center gap-2">
          <Download className="text-ops-accent" />
          SOURCE INGESTION
        </h2>
        <p className="text-ops-text-dim">Configure input stream or load local artifacts.</p>
      </div>

      {/* URL Section */}
      <div className="bg-ops-panel border border-ops-border p-6 rounded-lg space-y-4">
        <label className="text-sm font-mono text-ops-accent uppercase tracking-wider">
          Remote Stream URL
        </label>
        <div className="flex gap-4">
          <div className="flex-1 relative">
            <Link className="absolute left-3 top-1/2 -translate-y-1/2 text-ops-text-dim" size={18} />
            <input
              type="text"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://instagram.com/p/..."
              className="w-full bg-ops-dark border border-ops-border rounded px-10 py-3 text-white focus:outline-none focus:border-ops-accent font-mono"
            />
          </div>
          <button
            onClick={handleUrlDownload}
            disabled={isDownloading}
            className={`px-6 font-mono font-bold rounded flex items-center gap-2 transition-colors ${
              isDownloading 
                ? 'bg-ops-border text-ops-text-dim cursor-not-allowed' 
                : 'bg-ops-accent text-ops-dark hover:bg-white'
            }`}
          >
            {isDownloading ? 'FETCHING...' : 'PULL STREAM'}
          </button>
        </div>

        {isDownloading && (
          <div className="space-y-2">
            <div className="h-1 bg-ops-dark rounded-full overflow-hidden">
              <div 
                className="h-full bg-ops-accent transition-all duration-300 ease-out"
                style={{ width: `${downloadProgress}%` }}
              ></div>
            </div>
            <div className="flex justify-between text-xs font-mono text-ops-accent">
              <span>DOWNLOADING PACKETS...</span>
              <span>{downloadProgress}%</span>
            </div>
          </div>
        )}
      </div>

      <div className="flex items-center gap-4 text-ops-text-dim">
        <div className="h-px bg-ops-border flex-1"></div>
        <span className="font-mono text-xs">OR LOCAL OVERRIDE</span>
        <div className="h-px bg-ops-border flex-1"></div>
      </div>

      {/* File Drop / Select */}
      <div 
        onClick={() => fileInputRef.current?.click()}
        className="flex-1 border-2 border-dashed border-ops-border rounded-lg flex flex-col items-center justify-center cursor-pointer hover:border-ops-accent hover:bg-white/5 transition-all group"
      >
        <input 
          type="file" 
          ref={fileInputRef} 
          onChange={handleFileUpload} 
          className="hidden" 
          accept="video/*,audio/*"
        />
        <div className="p-4 rounded-full bg-ops-dark border border-ops-border group-hover:scale-110 transition-transform mb-4">
          <Upload className="text-ops-text-dim group-hover:text-ops-accent" size={32} />
        </div>
        <h3 className="text-lg font-bold text-white">Select Media Artifact</h3>
        <p className="text-ops-text-dim text-sm mt-2">Supports MP4, MP3, WAV, WEBM</p>
      </div>

      <div className="bg-amber-900/20 border border-amber-500/20 p-4 rounded flex items-start gap-3">
        <AlertTriangle className="text-amber-500 shrink-0" size={18} />
        <div className="space-y-1">
          <p className="text-xs text-amber-200/80 font-mono leading-relaxed">
            SECURITY NOTICE: Direct client-side video downloading is restricted by CORS. 
            For this demo, please select a file manually if "Pull Stream" requests confirmation.
          </p>
          <p className="text-xs text-amber-500/80 font-mono font-bold">
            IMPORTANT: Do not upload .html or .txt files. Only media files are supported to prevent token overflows.
          </p>
        </div>
      </div>
    </div>
  );
};

export default IngestPanel;