import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { File as ExpoFile, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import {
  HealthResponse,
  OutputFormat,
  PreviewResponse,
  ProbeResponse,
  RenderResponse,
  SelectedMedia,
  SeparateResponse,
  StudioParams,
} from '../types/studio';

const STORAGE_KEY_SERVER_URL = '@vocal_studio_server_url';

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
  // Nếu file đang là URL remote (ví dụ từ tab Tách Giọng AI -> Đưa vào Studio),
  // tải về cache để native XMLHttpRequest/RCTNetworking stream trực tiếp từ file://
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

/**
 * Gửi multipart/form-data chứa file video/audio.
 * - Web: dùng fetch chuẩn trình duyệt.
 * - Native (Android / iOS): dùng XMLHttpRequest để React Native RCTNetworking/OkHttp
 *   stream trực tiếp từ URI file:// hoặc content:// (tránh lỗi "Unsupported FormDataPart implementation"
 *   của expo/fetch trong Expo SDK 58 và tránh load video lớn vào RAM JS).
 */
async function postMultipartJson<T = any>(url: string, formData: FormData): Promise<T> {
  if (Platform.OS === 'web') {
    const res = await fetch(url, {
      method: 'POST',
      body: formData,
    });
    return await parseJsonOrThrow(res);
  }

  return await new Promise<T>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', url);
    xhr.timeout = 10 * 60 * 1000; // 10 phút cho video dài

    xhr.onload = () => {
      try {
        const data = parseJsonResponseText(xhr.responseText || '', xhr.status);
        resolve(data as T);
      } catch (err) {
        reject(err);
      }
    };

    xhr.onerror = () => {
      reject(
        new Error(
          'Không kết nối được máy chủ FFmpeg. Hãy kiểm tra lại địa chỉ IP trong Cài đặt và đảm bảo máy tính đang chạy "npm start".'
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
    const res = await fetch(`${clean}/api/health`, {
      signal: controller.signal,
    });
    return await parseJsonOrThrow(res);
  } finally {
    clearTimeout(timeout);
  }
}

export async function requestProbe(options: {
  serverUrl: string;
  media: SelectedMedia;
}): Promise<ProbeResponse> {
  const clean = options.serverUrl.trim().replace(/\/+$/, '');
  const formData = new FormData();
  await appendMediaToFormData(formData, 'media', options.media);

  return await postMultipartJson<ProbeResponse>(`${clean}/api/probe`, formData);
}

export async function requestSeparate(options: {
  serverUrl: string;
  media: SelectedMedia;
  outputFormat?: 'mp3' | 'wav';
}): Promise<SeparateResponse> {
  const clean = options.serverUrl.trim().replace(/\/+$/, '');
  const formData = new FormData();
  await appendMediaToFormData(formData, 'media', options.media);
  formData.append('outputFormat', options.outputFormat || 'mp3');

  const data = await postMultipartJson<SeparateResponse>(`${clean}/api/separate`, formData);
  return {
    ...data,
    vocalUrl: `${clean}${data.vocalUrl}`,
    beatUrl: `${clean}${data.beatUrl}`,
  };
}

export async function requestPreview(options: {
  serverUrl: string;
  media: SelectedMedia;
  beat?: SelectedMedia | null;
  params: StudioParams;
  previewStart: number;
  previewDuration?: number;
}): Promise<PreviewResponse> {
  const clean = options.serverUrl.trim().replace(/\/+$/, '');
  const formData = new FormData();
  await appendMediaToFormData(formData, 'media', options.media);
  if (options.beat) {
    await appendMediaToFormData(formData, 'beat', options.beat);
  }
  formData.append('params', JSON.stringify(options.params));
  formData.append('previewStart', String(options.previewStart));
  formData.append('previewDuration', String(options.previewDuration || 15));

  const data = await postMultipartJson<PreviewResponse>(`${clean}/api/preview`, formData);
  return {
    ...data,
    beforeUrl: `${clean}${data.beforeUrl}`,
    afterUrl: `${clean}${data.afterUrl}`,
  };
}

export async function requestRender(options: {
  serverUrl: string;
  media: SelectedMedia;
  beat?: SelectedMedia | null;
  params: StudioParams;
  outputFormat: OutputFormat;
}): Promise<RenderResponse> {
  const clean = options.serverUrl.trim().replace(/\/+$/, '');
  const formData = new FormData();
  await appendMediaToFormData(formData, 'media', options.media);
  if (options.beat) {
    await appendMediaToFormData(formData, 'beat', options.beat);
  }
  formData.append('params', JSON.stringify(options.params));
  formData.append('outputFormat', options.outputFormat);

  const data = await postMultipartJson<RenderResponse>(`${clean}/api/render`, formData);
  return {
    ...data,
    downloadUrl: `${clean}${data.downloadUrl}`,
  };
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

  const destFile = new ExpoFile(Paths.cache, filename);
  const downloaded = await ExpoFile.downloadFileAsync(downloadUrl, destFile, {
    idempotent: true,
  });

  const canShare = await Sharing.isAvailableAsync();
  if (canShare) {
    await Sharing.shareAsync(downloaded.uri, {
      mimeType,
      dialogTitle: 'Lưu hoặc chia sẻ bản thu Studio',
    });
    return 'shared';
  }
  return 'downloaded';
}
