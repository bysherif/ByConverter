export type Language = 'tr' | 'en';
export type ThemeMode = 'dark' | 'light';

export type NavSection =
  | 'home'
  | 'video'
  | 'audio'
  | 'image'
  | 'pdf'
  | 'tools'
  | 'archive'
  | 'repair'
  | 'queue'
  | 'history'
  | 'architecture'
  | 'settings';

export type MediaCategory = 'video' | 'audio' | 'image' | 'pdf' | 'archive' | 'text' | 'unknown';

export type JobStatus =
  | 'pending'
  | 'processing'
  | 'paused'
  | 'completed'
  | 'failed'
  | 'cancelled'
  | 'interrupted';

export type JobPriority = 'high' | 'normal' | 'low';

export type GpuPreference = 'auto' | 'cpu' | 'amd' | 'nvidia' | 'intel';

export interface QueueItem {
  id: string;
  fileName: string;
  sourceSize: number;
  sourceType: string;
  category: MediaCategory;
  operation: string;
  targetFormat: string;
  status: JobStatus;
  priority: JobPriority;
  progress: number;
  createdAt: number;
  startedAt?: number;
  completedAt?: number;
  elapsedMs?: number;
  outputName?: string;
  outputSize?: number;
  outputUrl?: string;
  errorMessage?: string;
  /** File exists only in current browser session */
  hasFileHandle?: boolean;
  /** Runtime config for actual conversion execution */
  params?: Record<string, string | number | boolean>;
}

export interface HistoryRecord {
  id: string;
  fileName: string;
  outputName: string;
  category: MediaCategory;
  operation: string;
  targetFormat: string;
  sourceSize: number;
  outputSize: number;
  durationMs: number;
  status: 'completed' | 'failed' | 'cancelled';
  timestamp: number;
  errorMessage?: string;
  gpuMode: string;
}

export interface AppSettings {
  language: Language;
  theme: ThemeMode;
  outputSuffix: string;
  preventOverwrite: boolean;
  preserveTransparency: boolean;
  gpuPreference: GpuPreference;
  defaultImageFormat: 'webp' | 'png' | 'jpeg' | 'bmp';
  defaultImageQuality: number;
  defaultVideoProfile: '480p' | '720p' | '1080p' | '1440p' | '4k';
  defaultAudioSampleRate: 44100 | 48000;
  defaultAudioChannels: 1 | 2;
  defaultZipLevel: number;
  autoStartQueue: boolean;
  saveHistory: boolean;
  desktopOutputDir: string;
}

export interface GpuInfo {
  vendor: string;
  renderer: string;
  detectedBrand: 'nvidia' | 'amd' | 'intel' | 'apple' | 'unknown';
  cpuCores: number;
  deviceMemoryGb: number | null;
  webCodecsAvailable: boolean;
  supportedCodecs: Array<{
    label: string;
    codec: string;
    hardwareAccelerated: boolean;
    supported: boolean;
  }>;
  fallbackActive: boolean;
  notes: string[];
}

export interface FileInspectionReport {
  fileName: string;
  size: number;
  extension: string;
  declaredMime: string;
  detectedSignature: string;
  detectedFormat: string;
  headerHex: string;
  signatureMatch: boolean;
  isEmpty: boolean;
  isSuspicious: boolean;
  warnings: string[];
  findings: Array<{
    check: string;
    passed: boolean;
    detail: string;
  }>;
  recoveryRecommendation: string;
}

export interface StagedFile {
  id: string;
  file: File;
  category: MediaCategory;
  previewUrl?: string;
  addedAt: number;
}
