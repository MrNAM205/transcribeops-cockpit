export enum AppState {
  IDLE = 'IDLE',
  PROCESSING_URL = 'PROCESSING_URL',
  FILE_READY = 'FILE_READY',
  TRANSCRIBING = 'TRANSCRIBING',
  COMPLETED = 'COMPLETED',
  ERROR = 'ERROR'
}

export interface MediaFile {
  file: File;
  previewUrl: string;
  type: 'video' | 'audio';
  base64?: string;
}

export interface TranscriptionResult {
  text: string;
  timestamp: string;
  model: string;
  task?: string;
}

export interface LogEntry {
  id: string;
  timestamp: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'error';
}

export type AnalysisTask = 'transcribe' | 'summarize' | 'sentiment' | 'clips' | 'audit' | 'custom';