import {
  ExportQuality,
  OutputFormat,
  PreviewResponse,
  ProbeInfo,
  ProbeResponse,
  ProcessingProgress,
  RenderResponse,
  SelectedMedia,
  SeparateResponse,
  StudioParams,
  VideoFramePreviewResponse,
  VisualizerStyle,
} from '../types/studio';

export interface PrepareRealtimeAudioResult {
  probe: ProbeInfo;
  vocalAudioUri: string;
  beatAudioUri: string | null;
}

export const isLocalEngineSupported = false;

export class ProcessingCancelledError extends Error {
  readonly isCancelled = true;
  constructor() {
    super('Đã hủy xử lý.');
    this.name = 'ProcessingCancelledError';
  }
}

export function isCancelledError(err: unknown): boolean {
  return (
    err instanceof ProcessingCancelledError ||
    Boolean((err as { isCancelled?: boolean } | null)?.isCancelled)
  );
}

export function getLocalEngineVersion(): string | null {
  return null;
}

function unsupported(): never {
  throw new Error('Trình duyệt Web cần kết nối máy chủ PC để xử lý FFmpeg.');
}

export async function localProbe(_media: SelectedMedia): Promise<ProbeResponse> {
  unsupported();
}

export async function localSeparate(_options: {
  media: SelectedMedia;
  outputFormat?: 'mp3' | 'wav';
  onProgress?: (p: ProcessingProgress) => void;
  onCancelReady?: (cancelFn: () => void) => void;
}): Promise<SeparateResponse> {
  unsupported();
}

export async function localPreview(_options: {
  media: SelectedMedia;
  beat?: SelectedMedia | null;
  params: StudioParams;
  previewStart: number;
  previewDuration?: number;
  skipWaveform?: boolean;
  onProgress?: (p: ProcessingProgress) => void;
  onCancelReady?: (cancelFn: () => void) => void;
}): Promise<PreviewResponse> {
  unsupported();
}

export async function localRender(_options: {
  media: SelectedMedia;
  beat?: SelectedMedia | null;
  params: StudioParams;
  outputFormat: OutputFormat;
  quality?: ExportQuality;
  onProgress?: (p: ProcessingProgress) => void;
  onCancelReady?: (cancelFn: () => void) => void;
}): Promise<RenderResponse> {
  unsupported();
}

export async function localRenderVisualizer(_options: {
  media: SelectedMedia;
  beat?: SelectedMedia | null;
  bgImage?: SelectedMedia | null;
  params: StudioParams;
  style?: VisualizerStyle;
  quality?: ExportQuality;
  onProgress?: (p: ProcessingProgress) => void;
  onCancelReady?: (cancelFn: () => void) => void;
}): Promise<RenderResponse> {
  unsupported();
}

export async function localPrepareRealtimeAudio(_options: {
  media: SelectedMedia;
  pitchSemitones?: number;
  isolateVocal?: boolean;
  speed?: number;
  preservePitch?: boolean;
  onProgress?: (p: ProcessingProgress) => void;
  onCancelReady?: (cancelFn: () => void) => void;
}): Promise<PrepareRealtimeAudioResult> {
  unsupported();
}

export async function localPrepareBeatAudio(
  _beat: SelectedMedia,
  _options?: { speed?: number; preservePitch?: boolean }
): Promise<string> {
  unsupported();
}

export async function localPreviewFrame(_options: {
  media: SelectedMedia;
  params: StudioParams;
  timeSec: number;
}): Promise<VideoFramePreviewResponse> {
  unsupported();
}
