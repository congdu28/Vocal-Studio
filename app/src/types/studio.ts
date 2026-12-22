export type StudioTab = 'studio' | 'record' | 'separate' | 'settings';
export type StudioMode = 'single' | 'mix';
export type EngineMode = 'local' | 'server';
export type OutputFormat = 'mp4' | 'mp3' | 'wav' | 'visualizer';
export type ExportQuality = 'compact' | 'standard' | 'high' | 'master';
export type VisualizerStyle = 'wave' | 'bars';
export type VideoAspectRatio = 'original' | '9:16' | '16:9' | '1:1' | '4:5' | '3:4';
export type VideoFitMode = 'crop' | 'blur' | 'pad';
export type VideoFilterPresetId =
  | 'none'
  | 'vivid'
  | 'warm'
  | 'cool'
  | 'cinema'
  | 'vintage'
  | 'bw'
  | 'fade';

export type TextStylePresetId = 'classic' | 'pill' | 'karaoke' | 'cinema' | 'neon';

export interface VideoTextLayer {
  id: string;
  text: string;
  x: number;              // 0.08 .. 0.92
  y: number;              // 0.08 .. 0.92
  fontSize: number;       // 24 .. 96 (relative to 720px short side)
  color: string;          // hex e.g. '#FFFFFF'
  bgColor: string | null; // hex or null
  bgOpacity: number;      // 0 .. 100
  outlineColor: string;   // hex
  outlineWidth: number;   // 0 .. 6
  bold: boolean;
  italic: boolean;
  stylePreset: TextStylePresetId;
  startSec: number;       // >= 0
  endSec: number;         // 0 = end of clip
  fade: boolean;
}

export interface VideoEditParams {
  aspectRatio: VideoAspectRatio;
  fitMode: VideoFitMode;
  speed: number;          // 0.5 .. 2.0
  preservePitch: boolean;
  filterPreset: VideoFilterPresetId;
  brightness: number;     // -50 .. 50
  contrast: number;       // -50 .. 50
  saturation: number;     // -100 .. 100
  temperature: number;    // -50 .. 50
  sharpen: number;        // 0 .. 100
  vignette: number;       // 0 .. 100
  textLayers: VideoTextLayer[];
}

export interface VideoFramePreviewResponse {
  uri: string;
  width: number;
  height: number;
}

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
  video: VideoEditParams;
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
  params: Omit<StudioParams, 'presetId' | 'trimStart' | 'trimEnd' | 'video'>;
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
  fps?: number;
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

export type ReleaseChangeKind = 'feat' | 'fix' | 'improve' | 'general';

export interface ReleaseChangeItem {
  title?: string;
  text: string;
  subItems?: string[];
  kind: ReleaseChangeKind;
}

export interface ReleaseVersionNotes {
  version: string;
  publishedAt: string | null;
  items: ReleaseChangeItem[];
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
  publishedAt?: string | null;
  changelog?: ReleaseVersionNotes[];
}
