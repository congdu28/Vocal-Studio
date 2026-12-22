export type StudioTab = 'studio' | 'record' | 'separate' | 'settings';
export type StudioMode = 'single' | 'mix';
export type EngineMode = 'local' | 'server';
export type OutputFormat = 'mp4' | 'mp3' | 'wav' | 'visualizer';
export type ExportQuality = 'compact' | 'standard' | 'high' | 'master';
export type VisualizerStyle = 'wave' | 'bars';

export interface ProcessingProgress {
  fraction: number; // 0 .. 1
  percent: number;  // 0 .. 100
  speed: number;    // e.g. 2.4x
  stage?: string;
}

export interface StudioParams {
  presetId: string;
  denoise: number;        // 0 .. 100
  dereverb: number;       // 0 .. 100
  declip: boolean;
  isolateVocal: boolean;
  pitchSemitones: number; // -6 .. +6 semitones
  warmth: number;         // -100 .. 100
  brightness: number;     // -100 .. 100
  deess: boolean;
  compression: number;    // 0 .. 100
  doubler: number;        // 0 .. 100 (Stereo Vocal Doubler)
  reverb: number;         // 0 .. 100
  echo: number;           // 0 .. 100
  loudnorm: boolean;
  vocalGain: number;      // 0 .. 200
  beatGain: number;       // 0 .. 200
  syncMs: number;         // -2000 .. 2000
  trimStart: number;      // seconds
  trimEnd: number;        // seconds (0 = end of file)
}

export interface StudioPreset {
  id: string;
  name: string;
  description: string;
  icon:
    | 'heart-outline'
    | 'musical-notes-outline'
    | 'cafe-outline'
    | 'flash-outline'
    | 'mic-outline'
    | 'star-outline';
  isCustom?: boolean;
  params: Omit<StudioParams, 'presetId' | 'trimStart' | 'trimEnd'>;
}

export interface SelectedMedia {
  uri: string;
  name: string;
  mimeType: string;
  size?: number;
  isVideo: boolean;
  durationSec?: number;
  webFile?: File;
}

export interface ProbeInfo {
  duration: number;
  hasVideo: boolean;
  hasAudio: boolean;
  width: number;
  height: number;
  audioCodec: string | null;
  videoCodec: string | null;
}

export interface ProbeResponse {
  probe: ProbeInfo;
  waveform?: number[] | null;
}

export interface AiCapabilities {
  vocalSeparation: 'demucs' | 'dsp-smart';
  deepDereverb: 'deepfilter' | 'dsp-deep';
}

export interface HealthResponse {
  ok: boolean;
  name: string;
  version: string;
  ffmpeg: boolean;
  aiCapabilities?: AiCapabilities;
}

export interface PreviewResponse {
  beforeUrl: string;
  afterUrl: string;
  previewStart: number;
  previewDuration: number;
  duration: number;
  probe: ProbeInfo;
  waveform?: number[] | null;
}

export interface RenderResponse {
  downloadUrl: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  duration: number;
  isVideo: boolean;
  format: OutputFormat;
}

export interface SeparateResponse {
  vocalUrl: string;
  beatUrl: string;
  vocalFilename: string;
  beatFilename: string;
  engine: 'demucs' | 'dsp-smart';
  duration: number;
  vocalSizeBytes: number;
  beatSizeBytes: number;
  format: 'mp3' | 'wav';
  mimeType: string;
}

export interface ReleaseInfo {
  currentVersion: string;
  latestVersion: string;
  hasUpdate: boolean;
  releaseName: string;
  body: string;
  htmlUrl: string;
  apkUrl: string | null;
  apkName: string | null;
  apkSize: number;
}
