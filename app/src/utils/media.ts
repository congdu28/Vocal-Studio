import { Platform } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { SelectedMedia } from '../types/studio';

export const VIDEO_EXTENSIONS = new Set([
  'mp4', 'mov', 'mkv', 'webm', 'avi', '3gp', '3g2', 'm4v', 'flv', 'wmv',
  'ts', 'm2ts', 'mts', 'mpg', 'mpeg', 'ogv', 'vob', 'f4v', 'asf', 'rmvb', 'mxf',
]);

export const AUDIO_EXTENSIONS = new Set([
  'mp3', 'm4a', 'wav', 'flac', 'ogg', 'opus', 'aac', 'wma', 'amr', 'aiff',
  'aif', 'caf', 'm4b', 'm4r', 'ac3', 'dts', 'mka', 'mp2', 'weba', 'awb',
]);

export function getExtension(filename?: string | null): string {
  if (!filename) return '';
  const clean = filename.split('?')[0].split('#')[0];
  const idx = clean.lastIndexOf('.');
  return idx >= 0 ? clean.slice(idx + 1).toLowerCase() : '';
}

export function guessIsVideo(mimeType?: string | null, name?: string | null): boolean {
  const mt = (mimeType || '').toLowerCase();
  if (mt.startsWith('video/')) return true;
  if (mt.startsWith('audio/')) return false;
  const ext = getExtension(name);
  if (VIDEO_EXTENSIONS.has(ext)) return true;
  if (AUDIO_EXTENSIONS.has(ext)) return false;
  return false;
}

export function guessMimeType(name?: string | null, rawMime?: string | null, isVideo = false): string {
  if (rawMime && rawMime !== 'application/octet-stream' && rawMime.includes('/')) {
    return rawMime;
  }
  const ext = getExtension(name);
  const map: Record<string, string> = {
    mp4: 'video/mp4',
    m4v: 'video/mp4',
    mov: 'video/quicktime',
    mkv: 'video/x-matroska',
    avi: 'video/x-msvideo',
    wmv: 'video/x-ms-wmv',
    flv: 'video/x-flv',
    webm: isVideo ? 'video/webm' : 'audio/webm',
    '3gp': 'video/3gpp',
    ts: 'video/mp2t',
    mts: 'video/mp2t',
    m2ts: 'video/mp2t',
    mpg: 'video/mpeg',
    mpeg: 'video/mpeg',
    ogv: 'video/ogg',
    mp3: 'audio/mpeg',
    m4a: 'audio/mp4',
    aac: 'audio/aac',
    wav: 'audio/wav',
    flac: 'audio/flac',
    ogg: 'audio/ogg',
    opus: 'audio/opus',
    wma: 'audio/x-ms-wma',
    amr: 'audio/amr',
    aiff: 'audio/aiff',
    aif: 'audio/aiff',
    caf: 'audio/x-caf',
    ac3: 'audio/ac3',
  };
  return map[ext] || (isVideo ? 'video/mp4' : 'audio/mpeg');
}

/**
 * Mở bộ chọn tệp KHÔNG GIỚI HẠN MIME (`*\/*`) để Android SAF / Zalo / Telegram / Máy ghi âm
 * không bao giờ làm mờ các định dạng như .flac, .mkv, .opus, .amr, .wma, .ts, .avi...
 */
export async function pickAnyMediaFile(
  mode: 'video-or-audio' | 'audio-only' = 'video-or-audio'
): Promise<SelectedMedia | null> {
  const res = await DocumentPicker.getDocumentAsync({
    type: '*/*',
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (res.canceled || !res.assets?.length) return null;
  const asset = res.assets[0];
  const isVideo = mode === 'audio-only' ? false : guessIsVideo(asset.mimeType, asset.name);
  const name = asset.name || (isVideo ? `video_${Date.now()}.mp4` : `audio_${Date.now()}.m4a`);
  return {
    uri: asset.uri,
    name,
    mimeType: guessMimeType(name, asset.mimeType, isVideo),
    size: asset.size,
    isVideo,
    webFile: asset.file,
  };
}

/**
 * Mở Thư viện ảnh/video (hữu ích khi chọn video quay trực tiếp bằng camera điện thoại).
 */
export async function pickVideoFromGallery(): Promise<SelectedMedia | null> {
  if (Platform.OS !== 'web') {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return null;
  }
  const res = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['videos'],
    quality: 1,
  });
  if (res.canceled || !res.assets?.length) return null;
  const asset = res.assets[0];
  const name = asset.fileName || `video_${Date.now()}.mp4`;
  return {
    uri: asset.uri,
    name,
    mimeType: guessMimeType(name, asset.mimeType, true),
    size: asset.fileSize,
    isVideo: true,
    durationSec: asset.duration ? asset.duration / 1000 : undefined,
    webFile: asset.file,
  };
}

/**
 * Mở Thư viện ảnh để chọn ảnh nền cho Video Sóng Âm 9:16.
 */
export async function pickImageFromGallery(): Promise<SelectedMedia | null> {
  if (Platform.OS !== 'web') {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return null;
  }
  const res = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    quality: 0.9,
  });
  if (res.canceled || !res.assets?.length) return null;
  const asset = res.assets[0];
  const name = asset.fileName || `bg_${Date.now()}.jpg`;
  return {
    uri: asset.uri,
    name,
    mimeType: guessMimeType(name, asset.mimeType, false),
    size: asset.fileSize,
    isVideo: false,
    webFile: asset.file,
  };
}
