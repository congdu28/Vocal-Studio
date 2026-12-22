export type StudioMode = 'single' | 'mix';
export type OutputFormat = 'mp4' | 'mp3' | 'wav';

export interface StudioParams {
  presetId: string;
  denoise: number;       // 0 .. 100
  warmth: number;        // -100 .. 100
  brightness: number;    // -100 .. 100
  deess: boolean;
  compression: number;   // 0 .. 100
  reverb: number;        // 0 .. 100
  echo: number;          // 0 .. 100
  loudnorm: boolean;
  vocalGain: number;     // 0 .. 200
  beatGain: number;      // 0 .. 200
  syncMs: number;        // -2000 .. 2000
  trimStart: number;     // seconds
  trimEnd: number;       // seconds (0 = end of file)
}

export interface StudioPreset {
  id: string;
  name: string;
  description: string;
  icon: 'heart' | 'musical-notes' | 'cafe' | 'flash' | 'mic';
  color: string;
  params: Omit<StudioParams, 'presetId' | 'trimStart' | 'trimEnd'>;
}

export interface SelectedMedia {
  uri: string;
  name: string;
  mimeType: string;
  size?: number;
  isVideo: boolean;
  durationSec?: number;
  // Trên Web có thể giữ thẳng đối tượng File để FormData upload chuẩn xác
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

export interface PreviewResponse {
  beforeUrl: string;
  afterUrl: string;
  previewStart: number;
  previewDuration: number;
  duration: number;
  probe: ProbeInfo;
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

export interface HealthResponse {
  ok: boolean;
  name: string;
  version: string;
  ffmpeg: boolean;
}
