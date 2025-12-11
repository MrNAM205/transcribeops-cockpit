import React, { useState, useEffect } from 'react';
import { Play, Pause, FileText, Cpu, Download, RefreshCw, AlertTriangle, Brain, Sparkles, MessageSquare, List, Film, ShieldCheck, Wand2, ArrowRight, Hash } from 'lucide-react';
import { MediaFile, AppState, TranscriptionResult, AnalysisTask } from '../types';
import { GEMINI_MODELS } from '../constants';
import { analyzeMedia, refineText } from '../services/geminiService';
import { downloadTextFile } from '../utils/fileHelpers';

interface TranscriptionPanelProps {
  mediaFile: MediaFile | null;
  setAppState: (state: AppState) => void;
  appState: AppState;
  addLog: (msg: string, type: 'info' | 'success' | 'warning' | 'error') => void;
  setTranscriptionResult: (result: TranscriptionResult) => void;
  transcriptionResult: TranscriptionResult | null;
}

const TranscriptionPanel: React.FC<TranscriptionPanelProps> = ({
  mediaFile,
  setAppState,
  appState,
  addLog,
  setTranscriptionResult,
  transcriptionResult
}) => {
  const [task, setTask] = useState<AnalysisTask>('transcribe');
  const [model, setModel] = useState(GEMINI_MODELS.FLASH);
  const [customInstruction, setCustomInstruction] = useState('');
  const [refineInstruction, setRefineInstruction] = useState('');
  const [isRefining, setIsRefining] = useState(false);
  const [isHoveringPreview, setIsHoveringPreview] = useState(false);
  const [clipPlatform, setClipPlatform] = useState<string>('tiktok');

  // Auto-switch model based on task for best performance/intelligence balance
  useEffect(() => {
    switch (task) {
      case 'transcribe':
        setModel(GEMINI_MODELS.FLASH); // Fast, efficient
        break;
      case 'summarize':
        setModel(GEMINI_MODELS.PRO); // Needs reasoning
        break;
      case 'sentiment':
        setModel(GEMINI_MODELS.FLASH_LITE); // Very fast, simple classification
        break;
      case 'clips':
        setModel(GEMINI_MODELS.FLASH); // Fast video processing
        break;
      case 'audit':
        setModel(GEMINI_MODELS.PRO); // Complex compliance reasoning
        break;
      case 'custom':
        setModel(GEMINI_MODELS.PRO); // Assume complex
        break;
    }
  }, [task]);

  const getTaskPrompt = (): string => {
    switch (task) {
      case 'transcribe':
        return `
          You are an expert transcriber. 
          1. Transcribe the audio from the provided media file accurately.
          2. Identify different speakers if possible (Speaker A, Speaker B, etc.).
          3. Add timestamps [MM:SS] periodically.
          4. Ignore background noise or non-verbal sounds unless relevant to the context.
          5. Output the result in clean Markdown format.
        `;
      case 'summarize':
        return `
          Analyze the provided media content.
          1. Provide a comprehensive Executive Summary of the content.
          2. List key events, decisions, or topics discussed in bullet points.
          3. Identify the primary outcome or conclusion.
          4. Format as Markdown.
        `;
      case 'sentiment':
        return `
          Analyze the emotional tone of the audio/video.
          1. Classify the overall sentiment (Positive, Negative, Neutral, Mixed).
          2. Provide a "Sentiment Score" from 1-10.
          3. List key moments where emotions peaked or changed.
          4. Return the result as a structured Markdown report.
        `;
      case 'clips':
        let platformContext = "";
        switch (clipPlatform) {
            case 'tiktok':
                platformContext = "Focus on fast-paced, high-energy moments (15-30s). Suggest trending sounds or visual hooks. Use popular hashtags.";
                break;
            case 'instagram':
                platformContext = "Focus on aesthetic or lifestyle moments. Captions should be polished. Suggest Reel audio concepts.";
                break;
            case 'facebook':
                platformContext = "Focus on emotional, community-driven, or shareable stories. Content can be slightly longer (30-90s).";
                break;
            case 'linkedin':
                 platformContext = "Focus on professional insights, leadership moments, or industry trends. Tone should be professional yet engaging.";
                 break;
            default:
                platformContext = "Focus on the most engaging moments.";
        }
        return `
          Analyze this media to create viral content specifically for ${clipPlatform.toUpperCase()}.
          Platform Strategy: ${platformContext}
          
          1. Identify 3-5 viral-worthy clips.
          2. Provide exact Start/End Timestamps.
          3. Draft a platform-specific caption.
          4. Explain the 'Hook' (why will people stop scrolling?).
          5. Format as a structured list in Markdown.
        `;
      case 'audit':
        return `
          Perform a Safety and Content Audit on this media.
          1. Flag any potential safety issues (PII, hate speech, dangerous acts).
          2. Rate the "Brand Safety" (Safe, Risky, Unsafe).
          3. List keywords that might trigger content filters.
          4. Provide a verdict: "Approved" or "Review Required".
          5. Format as a professional audit table in Markdown.
        `;
      case 'custom':
        return customInstruction || "Describe the content of this media file.";
      default:
        return "Describe the media.";
    }
  };

  const executeAnalysis = async (targetModel: string) => {
    if (!mediaFile || !mediaFile.base64) {
      addLog("No media file loaded in buffer.", 'error');
      setAppState(AppState.ERROR);
      return;
    }

    if (task === 'custom' && !customInstruction.trim()) {
       addLog("Custom instruction required.", 'warning');
       return;
    }

    setAppState(AppState.TRANSCRIBING);
    addLog(`Initializing ${task.toUpperCase()} protocol using ${targetModel}...`, 'info');
    
    const prompt = getTaskPrompt();

    try {
      const text = await analyzeMedia(mediaFile.base64, mediaFile.file.type, prompt, targetModel);
      
      const result: TranscriptionResult = {
        text,
        timestamp: new Date().toISOString(),
        model: targetModel,
        task: task === 'clips' ? `clips (${clipPlatform})` : task
      };
      
      setTranscriptionResult(result);
      setAppState(AppState.COMPLETED);
      addLog(`${task.toUpperCase()} successfully completed.`, 'success');
      
      setModel(targetModel);

    } catch (error: any) {
      const msg = error.message || String(error);
      
      if (msg.toLowerCase().includes('token') || msg.toLowerCase().includes('limit') || msg.includes('400')) {
        addLog(`Context Limit Warning: ${msg}`, 'warning');
        
        if (targetModel !== GEMINI_MODELS.PRO) {
          addLog("AUTO-FIX: Escalating to Gemini 3.0 Pro (Deep) and retrying...", 'success');
          setTimeout(() => {
            setModel(GEMINI_MODELS.PRO);
            executeAnalysis(GEMINI_MODELS.PRO);
          }, 500);
          return;
        } else {
          // If Pro also fails, it's a hard limit
          addLog("CRITICAL: Media exceeds maximum capacity (approx 1hr video / 1M tokens).", 'error');
          addLog("ADVICE: Please try a shorter clip or use an audio-only file.", 'info');
        }
      } else {
        addLog(`Inference failed: ${msg}`, 'error');
      }
      setAppState(AppState.ERROR);
    }
  };

  const handleRefine = async () => {
    if (!transcriptionResult || !refineInstruction.trim()) return;
    
    setIsRefining(true);
    addLog("Refining content with Gemini Flash...", 'info');
    
    try {
      const refinedText = await refineText(
        transcriptionResult.text, 
        refineInstruction, 
        GEMINI_MODELS.FLASH
      );
      
      setTranscriptionResult({
        ...transcriptionResult,
        text: refinedText,
        model: `${transcriptionResult.model} + Refine`
      });
      
      setRefineInstruction('');
      addLog("Content refinement complete.", 'success');
    } catch (error: any) {
      addLog(`Refinement failed: ${error.message}`, 'error');
    } finally {
      setIsRefining(false);
    }
  };

  const handleExecute = () => {
    executeAnalysis(model);
  };

  if (!mediaFile) {
    return (
      <div className="h-full flex flex-col items-center justify-center text-ops-text-dim">
        <Cpu size={48} className="mb-4 opacity-20" />
        <p className="font-mono">AWAITING MEDIA INPUT...</p>
      </div>
    );
  }

  return (
    <div className="h-full flex gap-6 p-8">
      {/* Left Column: Media & Controls */}
      <div className="w-1/3 flex flex-col gap-6">
        <div 
          className="relative bg-black rounded-lg overflow-hidden border border-ops-border group"
          onMouseEnter={() => setIsHoveringPreview(true)}
          onMouseLeave={() => setIsHoveringPreview(false)}
        >
          {mediaFile.type === 'video' ? (
            <video src={mediaFile.previewUrl} controls className="w-full h-48 object-cover" />
          ) : (
            <div className="w-full h-48 flex items-center justify-center bg-ops-dark">
              <div className="flex flex-col items-center gap-2">
                <div className="flex gap-1 items-end h-8">
                  <div className="w-1 bg-ops-accent h-4 animate-pulse"></div>
                  <div className="w-1 bg-ops-accent h-8 animate-pulse delay-75"></div>
                  <div className="w-1 bg-ops-accent h-6 animate-pulse delay-100"></div>
                  <div className="w-1 bg-ops-accent h-3 animate-pulse delay-150"></div>
                </div>
                <span className="text-xs font-mono text-ops-accent">AUDIO WAVEFORM</span>
              </div>
            </div>
          )}
          <div className="absolute top-2 left-2 bg-black/80 text-white text-[10px] font-mono px-2 py-1 rounded border border-white/10">
            {mediaFile.file.name.length > 20 ? mediaFile.file.name.substring(0, 20) + '...' : mediaFile.file.name}
          </div>
        </div>

        <div className="bg-ops-panel p-4 rounded border border-ops-border space-y-4">
          
          {/* Task Selector */}
          <div className="space-y-2">
            <label className="text-xs font-mono text-ops-text-dim flex items-center gap-2">
               <Brain size={12} /> INTELLIGENCE PROTOCOL
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button 
                onClick={() => setTask('transcribe')}
                className={`p-2 rounded border text-xs font-mono transition-colors flex flex-col items-center gap-1 ${task === 'transcribe' ? 'bg-ops-accent-dim border-ops-accent text-ops-accent' : 'bg-ops-dark border-ops-border text-ops-text-dim hover:bg-white/5'}`}
              >
                <FileText size={16} /> TRANSCRIBE
              </button>
              <button 
                onClick={() => setTask('summarize')}
                className={`p-2 rounded border text-xs font-mono transition-colors flex flex-col items-center gap-1 ${task === 'summarize' ? 'bg-ops-accent-dim border-ops-accent text-ops-accent' : 'bg-ops-dark border-ops-border text-ops-text-dim hover:bg-white/5'}`}
              >
                <List size={16} /> SUMMARIZE
              </button>
              <button 
                onClick={() => setTask('sentiment')}
                className={`p-2 rounded border text-xs font-mono transition-colors flex flex-col items-center gap-1 ${task === 'sentiment' ? 'bg-ops-accent-dim border-ops-accent text-ops-accent' : 'bg-ops-dark border-ops-border text-ops-text-dim hover:bg-white/5'}`}
              >
                <Sparkles size={16} /> SENTIMENT
              </button>
              <button 
                onClick={() => setTask('clips')}
                className={`p-2 rounded border text-xs font-mono transition-colors flex flex-col items-center gap-1 ${task === 'clips' ? 'bg-ops-accent-dim border-ops-accent text-ops-accent' : 'bg-ops-dark border-ops-border text-ops-text-dim hover:bg-white/5'}`}
              >
                <Film size={16} /> VIRAL CLIPS
              </button>
              <button 
                onClick={() => setTask('audit')}
                className={`p-2 rounded border text-xs font-mono transition-colors flex flex-col items-center gap-1 ${task === 'audit' ? 'bg-ops-accent-dim border-ops-accent text-ops-accent' : 'bg-ops-dark border-ops-border text-ops-text-dim hover:bg-white/5'}`}
              >
                <ShieldCheck size={16} /> SAFETY AUDIT
              </button>
              <button 
                onClick={() => setTask('custom')}
                className={`p-2 rounded border text-xs font-mono transition-colors flex flex-col items-center gap-1 ${task === 'custom' ? 'bg-ops-accent-dim border-ops-accent text-ops-accent' : 'bg-ops-dark border-ops-border text-ops-text-dim hover:bg-white/5'}`}
              >
                <MessageSquare size={16} /> CUSTOM
              </button>
            </div>
          </div>

          {/* Social Platform Sub-Selector */}
          {task === 'clips' && (
            <div className="space-y-2 animate-fade-in">
                <label className="text-xs font-mono text-ops-text-dim flex items-center gap-2">
                    <Hash size={12} /> TARGET PLATFORM
                </label>
                <div className="grid grid-cols-4 gap-2">
                    {['tiktok', 'instagram', 'facebook', 'linkedin'].map(p => (
                        <button
                            key={p}
                            onClick={() => setClipPlatform(p)}
                            className={`p-1.5 rounded border text-[10px] font-mono uppercase transition-colors ${
                                clipPlatform === p 
                                ? 'bg-ops-accent-dim border-ops-accent text-ops-accent' 
                                : 'bg-ops-dark border-ops-border text-ops-text-dim hover:bg-white/5'
                            }`}
                        >
                            {p}
                        </button>
                    ))}
                </div>
            </div>
          )}

          {/* Custom Prompt Input */}
          {task === 'custom' && (
            <div className="space-y-2 animate-fade-in">
               <label className="text-xs font-mono text-ops-text-dim">CUSTOM INSTRUCTIONS</label>
               <textarea 
                 value={customInstruction}
                 onChange={(e) => setCustomInstruction(e.target.value)}
                 placeholder="e.g., List every proper noun mentioned..."
                 className="w-full h-24 bg-ops-dark border border-ops-border text-white text-xs p-2 rounded focus:border-ops-accent outline-none font-mono resize-none"
               />
            </div>
          )}

          {/* Model Selector */}
          <div className="space-y-2">
            <label className="text-xs font-mono text-ops-text-dim">ALLOCATED MODEL</label>
            <select 
              value={model} 
              onChange={(e) => setModel(e.target.value)}
              className="w-full bg-ops-dark border border-ops-border text-white text-sm p-2 rounded focus:border-ops-accent outline-none font-mono"
            >
              <option value={GEMINI_MODELS.FLASH}>GEMINI 2.5 FLASH (BALANCED)</option>
              <option value={GEMINI_MODELS.FLASH_LITE}>GEMINI FLASH LITE (FASTEST)</option>
              <option value={GEMINI_MODELS.PRO}>GEMINI 3.0 PRO (REASONING)</option>
            </select>
            <div className="text-[10px] text-ops-text-dim font-mono text-right">
              {model === GEMINI_MODELS.FLASH_LITE ? 'OPTIMIZED FOR SPEED' : model === GEMINI_MODELS.PRO ? 'OPTIMIZED FOR COMPLEXITY' : 'GENERAL PURPOSE'}
            </div>
          </div>

          <button
            onClick={handleExecute}
            disabled={appState === AppState.TRANSCRIBING}
            className={`w-full py-3 rounded font-mono font-bold flex items-center justify-center gap-2 transition-all ${
              appState === AppState.TRANSCRIBING
                ? 'bg-ops-border text-white/50 cursor-wait'
                : 'bg-ops-accent text-ops-dark hover:bg-white hover:shadow-[0_0_15px_rgba(0,255,157,0.4)]'
            }`}
          >
            {appState === AppState.TRANSCRIBING ? (
              <>
                <RefreshCw className="animate-spin" size={16} /> PROCESSING...
              </>
            ) : (
              <>
                <Cpu size={16} /> EXECUTE PROTOCOL
              </>
            )}
          </button>
          
          {appState === AppState.ERROR && (
            <div className="flex items-start gap-2 p-2 bg-red-500/10 border border-red-500/20 rounded animate-fade-in">
              <AlertTriangle size={14} className="text-red-500 mt-0.5 shrink-0" />
              <div className="space-y-1">
                <p className="text-[10px] text-red-200 font-mono leading-tight">
                    Critical Error Encountered.
                </p>
                <button 
                    onClick={() => setAppState(AppState.FILE_READY)}
                    className="text-[10px] text-red-400 underline hover:text-red-300"
                >
                    RESET STATE
                </button>
              </div>
            </div>
          )}
        </div>
        
        {/* Logs Preview (Mini) */}
        <div className="flex-1 bg-ops-dark border border-ops-border rounded p-4 font-mono text-xs overflow-hidden opacity-60">
           <div className="text-ops-accent mb-2 border-b border-ops-border pb-1">STATUS MONITOR</div>
           <div className="space-y-1">
             <div className="text-ops-text-dim">Ready for tasking.</div>
             {appState === AppState.TRANSCRIBING && <div className="text-amber-400 animate-pulse">>> Uploading payload...</div>}
           </div>
        </div>
      </div>

      {/* Right Column: Output */}
      <div className="flex-1 bg-ops-dark border border-ops-border rounded-lg flex flex-col overflow-hidden">
        <div className="p-4 border-b border-ops-border flex justify-between items-center bg-ops-panel">
          <div className="flex items-center gap-2">
            <FileText size={16} className="text-ops-accent" />
            <span className="font-mono text-sm text-white font-bold">
              {task === 'transcribe' ? 'TRANSCRIPT.MD' : 
               task === 'summarize' ? 'SUMMARY.MD' : 
               task === 'sentiment' ? 'SENTIMENT.MD' : 
               task === 'clips' ? 'CLIPS.MD' : 
               task === 'audit' ? 'AUDIT_REPORT.MD' : 'RESULT.MD'}
            </span>
          </div>
          {transcriptionResult && (
            <button 
              onClick={() => downloadTextFile(transcriptionResult.text, 'analysis_result.txt')}
              className="text-xs flex items-center gap-1 text-ops-text-dim hover:text-white transition-colors"
            >
              <Download size={14} /> EXPORT
            </button>
          )}
        </div>
        
        <div className="flex-1 p-6 overflow-y-auto font-mono text-sm leading-relaxed text-gray-300 whitespace-pre-wrap selection:bg-ops-accent selection:text-ops-dark">
          {transcriptionResult ? (
            transcriptionResult.text
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-ops-text-dim/30">
              <span className="text-4xl mb-4 font-bold">NO DATA</span>
              <span>Select a protocol and execute to view results</span>
            </div>
          )}
        </div>

        {/* Refinement Section */}
        {transcriptionResult && (
          <div className="p-4 bg-ops-panel border-t border-ops-border space-y-2">
            <div className="flex items-center gap-2 text-xs font-mono text-ops-text-dim">
              <Wand2 size={12} />
              <span>REFINE CONTENT</span>
            </div>
            <div className="flex gap-2">
              <input 
                type="text" 
                value={refineInstruction}
                onChange={(e) => setRefineInstruction(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleRefine()}
                placeholder="e.g. Fix typos, translate to Spanish, or make it more professional..."
                className="flex-1 bg-ops-dark border border-ops-border rounded px-3 py-2 text-xs text-white focus:border-ops-accent outline-none font-mono"
              />
              <button 
                onClick={handleRefine}
                disabled={isRefining || !refineInstruction}
                className="bg-ops-border hover:bg-ops-accent hover:text-ops-dark text-white px-3 rounded transition-colors disabled:opacity-50"
              >
                {isRefining ? <RefreshCw size={14} className="animate-spin" /> : <ArrowRight size={14} />}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default TranscriptionPanel;