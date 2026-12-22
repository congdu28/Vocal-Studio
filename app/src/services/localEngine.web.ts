import {
  OutputFormat,
  PreviewResponse,
  ProbeResponse,
  ProcessingProgress,
  RenderResponse,
  SelectedMedia,
  SeparateResponse,
  StudioParams,
  VisualizerStyle,
} from '../types/studio';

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
  onProgress?: (p: ProcessingProgress) => void;
  onCancelReady?: (cancelFn: () => void) => void;
}): Promise<RenderResponse> {
  unsupported();
}
