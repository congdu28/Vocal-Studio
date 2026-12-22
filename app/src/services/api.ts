import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { File as ExpoFile, Paths } from 'expo-file-system';
import * as MediaLibrary from 'expo-media-library';
import * as Sharing from 'expo-sharing';
import {
  EngineMode,
  ExportQuality,
  HealthResponse,
  OutputFormat,
  PreviewResponse,
  ProbeResponse,
  ProcessingProgress,
  RenderResponse,
  SelectedMedia,
  SeparateResponse,
  StudioParams,
  VideoFramePreviewResponse,
  VisualizerStyle,
} from '../types/studio';
import {
  isCancelledError,
  isLocalEngineSupported,
  localPrepareBeatAudio,
  localPrepareRealtimeAudio,
  localPreview,
  localPreviewFrame,
  localProbe,
  localRender,
  localRenderVisualizer,
  localSeparate,
  PrepareRealtimeAudioResult,
  ProcessingCancelledError,
} from './localEngine';

export { isLocalEngineSupported, getLocalEngineVersion, isCancelledError } from './localEngine';

const STORAGE_KEY_SERVER_URL = '@vocal_studio_server_url';
const STORAGE_KEY_ENGINE_MODE = '@vocal_studio_engine_mode';

export function getDefaultEngineMode(): EngineMode {
  return isLocalEngineSupported ? 'local' : 'server';
}

export async function loadSavedEngineMode(): Promise<EngineMode> {
  if (!isLocalEngineSupported) return 'server';
  try {
    const saved = await AsyncStorage.getItem(STORAGE_KEY_ENGINE_MODE);
    if (saved === 'server' || saved === 'local') return saved;
  } catch {
    // ignore
  }
  return 'local';
}

export async function saveEngineMode(mode: EngineMode): Promise<EngineMode> {
  const effective: EngineMode = isLocalEngineSupported ? mode : 'server';
  try {
    await AsyncStorage.setItem(STORAGE_KEY_ENGINE_MODE, effective);
  } catch {
    // ignore
  }
  return effective;
}

export function getDefaultServerUrl(): string {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    const { origin, port } = window.location;
    if (port === '4000' || (!port && origin.startsWith('http'))) {
      return origin;
    }
    return 'http://localhost:4000';
  }
  return 'http://192.168.1.10:4000';
}

export async function loadSavedServerUrl(): Promise<string> {
  try {
    const saved = await AsyncStorage.getItem(STORAGE_KEY_SERVER_URL);
    if (saved && saved.trim()) {
      return saved.trim().replace(/\/+$/, '');
    }
  } catch {
    // ignore storage errors
  }
  return getDefaultServerUrl();
}

export async function saveServerUrl(url: string): Promise<string> {
  const clean = url.trim().replace(/\/+$/, '');
  try {
    await AsyncStorage.setItem(STORAGE_KEY_SERVER_URL, clean);
  } catch {
    // ignore storage errors
  }
  return clean;
}

async function appendMediaToFormData(
  formData: FormData,
  fieldName: string,
  media: SelectedMedia
) {
  if (Platform.OS === 'web') {
    if (media.webFile) {
      formData.append(fieldName, media.webFile, media.name);
      return;
    }
    const resp = await fetch(media.uri);
    const blob = await resp.blob();
    formData.append(fieldName, blob, media.name);
    return;
  }

  let localUri = media.uri;
  if (/^https?:\/\//i.test(localUri)) {
    const safeName = (media.name || `media_${Date.now()}.mp3`).replace(/[^a-zA-Z0-9._-]/g, '_');
    const destFile = new ExpoFile(Paths.cache, `upload_${safeName}`);
    const downloaded = await ExpoFile.downloadFileAsync(localUri, destFile, {
      idempotent: true,
    });
    localUri = downloaded.uri;
  }

  formData.append(fieldName, {
    uri: localUri,
    name: media.name,
    type: media.mimeType || (media.isVideo ? 'video/mp4' : 'audio/mpeg'),
  } as any);
}

function parseJsonResponseText(text: string, status: number) {
  let json: any = null;
  try {
    json = text ? JSON.parse(text) : {};
  } catch {
    json = { error: text || `HTTP ${status}` };
  }
  if (status < 200 || status >= 300) {
    throw new Error(json?.error || `Máy chủ trả về lỗi HTTP ${status}`);
  }
  return json;
}

async function parseJsonOrThrow(res: Response) {
  const text = await res.text();
  return parseJsonResponseText(text, res.status);
}

async function postMultipartJson<T = any>(
  url: string,
  formData: FormData,
  opts?: {
    onProgress?: (p: ProcessingProgress) => void;
    onCancelReady?: (cancelFn: () => void) => void;
  }
): Promise<T> {
  if (Platform.OS === 'web') {
    const controller = new AbortController();
    opts?.onCancelReady?.(() => controller.abort());
    opts?.onProgress?.({ fraction: 0.25, percent: 25, speed: 0, stage: 'Đang gửi tới máy chủ PC...' });
    try {
      const res = await fetch(url, { method: 'POST', body: formData, signal: controller.signal });
      opts?.onProgress?.({ fraction: 0.85, percent: 85, speed: 0, stage: 'Đang hoàn tất...' });
      return await parseJsonOrThrow(res);
    } catch (err: any) {
      if (err?.name === 'AbortError') throw new ProcessingCancelledError();
      throw err;
    }
  }

  return await new Promise<T>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', url);
    xhr.timeout = 10 * 60 * 1000;

    opts?.onCancelReady?.(() => {
      try {
        xhr.abort();
      } catch {
        // ignore
      }
    });

    if (opts?.onProgress) {
      xhr.upload.onprogress = (ev) => {
        if (ev.lengthComputable && ev.total > 0) {
          const frac = Math.min(0.45, (ev.loaded / ev.total) * 0.45);
          opts.onProgress?.({
            fraction: frac,
            percent: Math.round(frac * 100),
            speed: 0,
            stage: 'Đang tải lên máy chủ PC...',
          });
        }
      };
    }

    xhr.onload = () => {
      try {
        opts?.onProgress?.({ fraction: 1, percent: 100, speed: 0 });
        resolve(parseJsonResponseText(xhr.responseText || '', xhr.status) as T);
      } catch (err) {
        reject(err);
      }
    };
    xhr.onabort = () => {
      reject(new ProcessingCancelledError());
    };
    xhr.onerror = () => {
      reject(
        new Error(
          'Không kết nối được máy chủ PC. Bạn có thể chuyển sang chế độ "Trên điện thoại (Offline)" trong Cài đặt.'
        )
      );
    };
    xhr.ontimeout = () => {
      reject(new Error('Hết thời gian chờ khi tải file lên máy chủ. Vui lòng thử lại.'));
    };
    xhr.send(formData);
  });
}

export async function checkHealth(baseUrl: string): Promise<HealthResponse> {
  const clean = baseUrl.trim().replace(/\/+$/, '');
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(`${clean}/api/health`, { signal: controller.signal });
    return await parseJsonOrThrow(res);
  } finally {
    clearTimeout(timeout);
  }
}

export async function requestProbe(options: {
  engineMode?: EngineMode;
  serverUrl: string;
  media: SelectedMedia;
}): Promise<ProbeResponse> {
  const mode = options.engineMode ?? getDefaultEngineMode();
  if (mode === 'local' && isLocalEngineSupported) {
    return await localProbe(options.media);
  }
  const clean = options.serverUrl.trim().replace(/\/+$/, '');
  const formData = new FormData();
  await appendMediaToFormData(formData, 'media', options.media);
  return await postMultipartJson<ProbeResponse>(`${clean}/api/probe`, formData);
}

export async function requestSeparate(options: {
  engineMode?: EngineMode;
  serverUrl: string;
  media: SelectedMedia;
  outputFormat?: 'mp3' | 'wav';
  onProgress?: (p: ProcessingProgress) => void;
  onCancelReady?: (cancelFn: () => void) => void;
}): Promise<SeparateResponse> {
  const mode = options.engineMode ?? getDefaultEngineMode();
  if (mode === 'local' && isLocalEngineSupported) {
    return await localSeparate({
      media: options.media,
      outputFormat: options.outputFormat,
      onProgress: options.onProgress,
      onCancelReady: options.onCancelReady,
    });
  }
  const clean = options.serverUrl.trim().replace(/\/+$/, '');
  const formData = new FormData();
  await appendMediaToFormData(formData, 'media', options.media);
  formData.append('outputFormat', options.outputFormat || 'mp3');

  const data = await postMultipartJson<SeparateResponse>(`${clean}/api/separate`, formData, {
    onProgress: options.onProgress,
    onCancelReady: options.onCancelReady,
  });
  return {
    ...data,
    vocalUrl: `${clean}${data.vocalUrl}`,
    beatUrl: `${clean}${data.beatUrl}`,
  };
}

export async function requestPreview(options: {
  engineMode?: EngineMode;
  serverUrl: string;
  media: SelectedMedia;
  beat?: SelectedMedia | null;
  params: StudioParams;
  previewStart: number;
  previewDuration?: number;
  skipWaveform?: boolean;
  onProgress?: (p: ProcessingProgress) => void;
  onCancelReady?: (cancelFn: () => void) => void;
}): Promise<PreviewResponse> {
  const mode = options.engineMode ?? getDefaultEngineMode();
  if (mode === 'local' && isLocalEngineSupported) {
    return await localPreview({
      media: options.media,
      beat: options.beat,
      params: options.params,
      previewStart: options.previewStart,
      previewDuration: options.previewDuration,
      skipWaveform: options.skipWaveform,
      onProgress: options.onProgress,
      onCancelReady: options.onCancelReady,
    });
  }
  const clean = options.serverUrl.trim().replace(/\/+$/, '');
  const formData = new FormData();
  await appendMediaToFormData(formData, 'media', options.media);
  if (options.beat) await appendMediaToFormData(formData, 'beat', options.beat);
  formData.append('params', JSON.stringify(options.params));
  formData.append('previewStart', String(options.previewStart));
  formData.append('previewDuration', String(options.previewDuration || 15));

  const data = await postMultipartJson<PreviewResponse>(`${clean}/api/preview`, formData, {
    onProgress: options.onProgress,
    onCancelReady: options.onCancelReady,
  });
  return {
    ...data,
    beforeUrl: `${clean}${data.beforeUrl}`,
    afterUrl: `${clean}${data.afterUrl}`,
  };
}

export async function requestRender(options: {
  engineMode?: EngineMode;
  serverUrl: string;
  media: SelectedMedia;
  beat?: SelectedMedia | null;
  params: StudioParams;
  outputFormat: OutputFormat;
  quality?: ExportQuality;
  onProgress?: (p: ProcessingProgress) => void;
  onCancelReady?: (cancelFn: () => void) => void;
}): Promise<RenderResponse> {
  const mode = options.engineMode ?? getDefaultEngineMode();
  const quality: ExportQuality = options.quality || 'standard';
  if (mode === 'local' && isLocalEngineSupported) {
    return await localRender({
      media: options.media,
      beat: options.beat,
      params: options.params,
      outputFormat: options.outputFormat,
      quality,
      onProgress: options.onProgress,
      onCancelReady: options.onCancelReady,
    });
  }
  const clean = options.serverUrl.trim().replace(/\/+$/, '');
  const formData = new FormData();
  await appendMediaToFormData(formData, 'media', options.media);
  if (options.beat) await appendMediaToFormData(formData, 'beat', options.beat);
  formData.append('params', JSON.stringify(options.params));
  formData.append('outputFormat', options.outputFormat);
  formData.append('quality', quality);

  const data = await postMultipartJson<RenderResponse>(`${clean}/api/render`, formData, {
    onProgress: options.onProgress,
    onCancelReady: options.onCancelReady,
  });
  return {
    ...data,
    downloadUrl: `${clean}${data.downloadUrl}`,
  };
}

export async function requestVisualizer(options: {
  engineMode?: EngineMode;
  serverUrl: string;
  media: SelectedMedia;
  beat?: SelectedMedia | null;
  bgImage?: SelectedMedia | null;
  params: StudioParams;
  style?: VisualizerStyle;
  quality?: ExportQuality;
  onProgress?: (p: ProcessingProgress) => void;
  onCancelReady?: (cancelFn: () => void) => void;
}): Promise<RenderResponse> {
  const mode = options.engineMode ?? getDefaultEngineMode();
  const quality: ExportQuality = options.quality || 'standard';
  if (mode === 'local' && isLocalEngineSupported) {
    return await localRenderVisualizer({
      media: options.media,
      beat: options.beat,
      bgImage: options.bgImage,
      params: options.params,
      style: options.style,
      quality,
      onProgress: options.onProgress,
      onCancelReady: options.onCancelReady,
    });
  }
  const clean = options.serverUrl.trim().replace(/\/+$/, '');
  const formData = new FormData();
  await appendMediaToFormData(formData, 'media', options.media);
  if (options.beat) await appendMediaToFormData(formData, 'beat', options.beat);
  if (options.bgImage) await appendMediaToFormData(formData, 'bgImage', options.bgImage);
  formData.append('params', JSON.stringify(options.params));
  formData.append('style', options.style || 'wave');
  formData.append('quality', quality);

  const data = await postMultipartJson<RenderResponse>(`${clean}/api/visualizer`, formData, {
    onProgress: options.onProgress,
    onCancelReady: options.onCancelReady,
  });
  return {
    ...data,
    downloadUrl: `${clean}${data.downloadUrl}`,
  };
}

export async function requestPrepareRealtimeAudio(options: {
  engineMode?: EngineMode;
  serverUrl: string;
  media: SelectedMedia;
  pitchSemitones?: number;
  isolateVocal?: boolean;
  speed?: number;
  preservePitch?: boolean;
  onProgress?: (p: ProcessingProgress) => void;
  onCancelReady?: (cancelFn: () => void) => void;
}): Promise<PrepareRealtimeAudioResult> {
  const mode = options.engineMode ?? getDefaultEngineMode();
  const speed = Math.max(0.5, Math.min(2, Number(options.speed) || 1));
  const preservePitch = options.preservePitch !== false;
  if (mode === 'local' && isLocalEngineSupported) {
    return await localPrepareRealtimeAudio({
      media: options.media,
      pitchSemitones: options.pitchSemitones,
      isolateVocal: options.isolateVocal,
      speed,
      preservePitch,
      onProgress: options.onProgress,
      onCancelReady: options.onCancelReady,
    });
  }

  const pitch = Number(options.pitchSemitones) || 0;
  const needsServer =
    Math.abs(pitch) >= 0.05 ||
    Boolean(options.isolateVocal) ||
    options.media.isVideo ||
    (preservePitch && Math.abs(speed - 1) >= 0.01);

  if (!needsServer && Platform.OS === 'web') {
    return {
      probe: {
        duration: options.media.durationSec || 0,
        hasVideo: options.media.isVideo,
        hasAudio: true,
        width: 0,
        height: 0,
        audioCodec: null,
        videoCodec: null,
      },
      vocalAudioUri: options.media.uri,
      beatAudioUri: null,
    };
  }

  const clean = options.serverUrl.trim().replace(/\/+$/, '');
  const formData = new FormData();
  await appendMediaToFormData(formData, 'media', options.media);
  formData.append('pitchSemitones', String(pitch));
  formData.append('isolateVocal', options.isolateVocal ? 'true' : 'false');
  formData.append('speed', String(speed));
  formData.append('preservePitch', preservePitch ? 'true' : 'false');

  const data = await postMultipartJson<{
    probe: PrepareRealtimeAudioResult['probe'];
    vocalAudioUrl: string;
    beatAudioUrl: string | null;
  }>(`${clean}/api/prepare-audio`, formData, {
    onProgress: options.onProgress,
    onCancelReady: options.onCancelReady,
  });
  return {
    probe: data.probe,
    vocalAudioUri: `${clean}${data.vocalAudioUrl}`,
    beatAudioUri: data.beatAudioUrl ? `${clean}${data.beatAudioUrl}` : null,
  };
}

export async function requestPrepareBeatAudio(options: {
  engineMode?: EngineMode;
  beat: SelectedMedia;
  speed?: number;
  preservePitch?: boolean;
}): Promise<string> {
  const mode = options.engineMode ?? getDefaultEngineMode();
  if (mode === 'local' && isLocalEngineSupported) {
    return await localPrepareBeatAudio(options.beat, {
      speed: options.speed,
      preservePitch: options.preservePitch,
    });
  }
  return options.beat.uri;
}

export async function requestVideoFramePreview(options: {
  engineMode?: EngineMode;
  serverUrl: string;
  media: SelectedMedia;
  params: StudioParams;
  timeSec: number;
}): Promise<VideoFramePreviewResponse> {
  const mode = options.engineMode ?? getDefaultEngineMode();
  if (mode === 'local' && isLocalEngineSupported) {
    return await localPreviewFrame({
      media: options.media,
      params: options.params,
      timeSec: options.timeSec,
    });
  }
  const clean = options.serverUrl.trim().replace(/\/+$/, '');
  const formData = new FormData();
  await appendMediaToFormData(formData, 'media', options.media);
  formData.append('params', JSON.stringify(options.params));
  formData.append('timeSec', String(options.timeSec || 0));

  const data = await postMultipartJson<{
    frameUrl: string;
    width: number;
    height: number;
  }>(`${clean}/api/preview-frame`, formData);
  return {
    uri: `${clean}${data.frameUrl}`,
    width: data.width,
    height: data.height,
  };
}

/**
 * Lưu 1 chạm trực tiếp vào Thư viện điện thoại (album "Vocal Studio").
 */
export async function saveToGallery(downloadUrl: string, filename: string): Promise<string> {
  if (Platform.OS === 'web') {
    await saveOrShareFile(downloadUrl, filename, 'application/octet-stream');
    return 'Đã tải file về máy tính.';
  }

  let localUri = downloadUrl;
  if (/^https?:\/\//i.test(downloadUrl)) {
    const destFile = new ExpoFile(Paths.cache, filename);
    const downloaded = await ExpoFile.downloadFileAsync(downloadUrl, destFile, {
      idempotent: true,
    });
    localUri = downloaded.uri;
  }

  const isAudio = /\.(mp3|wav|m4a|flac|ogg|aac)$/i.test(filename);
  const granular: MediaLibrary.GranularPermission[] = isAudio
    ? ['audio']
    : ['video', 'photo'];

  let perm = await MediaLibrary.requestPermissionsAsync(true, granular);
  if (!perm.granted) {
    perm = await MediaLibrary.requestPermissionsAsync(false, ['photo', 'video', 'audio']);
  }
  if (!perm.granted) {
    throw new Error('Bạn chưa cấp quyền lưu vào Thư viện thiết bị.');
  }

  const asset = await MediaLibrary.Asset.create(localUri);

  try {
    const existingAlbum = await MediaLibrary.Album.get('Vocal Studio');
    if (existingAlbum) {
      await existingAlbum.add(asset);
    } else {
      await MediaLibrary.Album.create('Vocal Studio', [asset], true);
    }
    return 'Đã lưu vào Thư viện (album Vocal Studio).';
  } catch {
    return 'Đã lưu thành công vào Thư viện thiết bị.';
  }
}

export async function saveOrShareFile(
  downloadUrl: string,
  filename: string,
  mimeType: string
): Promise<'downloaded' | 'shared'> {
  if (Platform.OS === 'web' && typeof document !== 'undefined') {
    const sep = downloadUrl.includes('?') ? '&' : '?';
    const a = document.createElement('a');
    a.href = `${downloadUrl}${sep}download=1`;
    a.download = filename;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    return 'downloaded';
  }

  let localUri = downloadUrl;
  // File cục bộ (file://) từ FFmpeg trên máy chia sẻ/lưu thẳng, không cần tải lại
  if (/^https?:\/\//i.test(downloadUrl)) {
    const destFile = new ExpoFile(Paths.cache, filename);
    const downloaded = await ExpoFile.downloadFileAsync(downloadUrl, destFile, {
      idempotent: true,
    });
    localUri = downloaded.uri;
  }

  const canShare = await Sharing.isAvailableAsync();
  if (canShare) {
    await Sharing.shareAsync(localUri, {
      mimeType,
      dialogTitle: 'Lưu hoặc chia sẻ bản thu Studio',
    });
    return 'shared';
  }
  return 'downloaded';
}
