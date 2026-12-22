import {
  OutputFormat,
  PreviewResponse,
  ProbeResponse,
  RenderResponse,
  SelectedMedia,
  SeparateResponse,
  StudioParams,
} from '../types/studio';

export const isLocalEngineSupported = false;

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
}): Promise<SeparateResponse> {
  unsupported();
}

export async function localPreview(_options: {
  media: SelectedMedia;
  beat?: SelectedMedia | null;
  params: StudioParams;
  previewStart: number;
  previewDuration?: number;
}): Promise<PreviewResponse> {
  unsupported();
}

export async function localRender(_options: {
  media: SelectedMedia;
  beat?: SelectedMedia | null;
  params: StudioParams;
  outputFormat: OutputFormat;
}): Promise<RenderResponse> {
  unsupported();
}
