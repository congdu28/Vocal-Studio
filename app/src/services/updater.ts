import { Linking, Platform } from 'react-native';
import { File as ExpoFile, Paths } from 'expo-file-system';
import * as IntentLauncher from 'expo-intent-launcher';
import { APP_VERSION } from '../constants/version';
import { ReleaseInfo } from '../types/studio';

export const GITHUB_REPO = 'congdu28/Vocal-Studio';

function parseVersionParts(version: string): number[] {
  return version
    .trim()
    .replace(/^v/i, '')
    .split('.')
    .map((p) => {
      const n = parseInt(p, 10);
      return Number.isFinite(n) ? n : 0;
    });
}

/**
 * So sánh 2 phiên bản kiểu v1.0, v1.1, v1.2.1.
 * Trả về > 0 nếu a > b, < 0 nếu a < b, 0 nếu bằng nhau.
 */
export function compareVersions(a: string, b: string): number {
  const pa = parseVersionParts(a);
  const pb = parseVersionParts(b);
  const len = Math.max(pa.length, pb.length, 3);
  for (let i = 0; i < len; i++) {
    const na = pa[i] || 0;
    const nb = pb[i] || 0;
    if (na > nb) return 1;
    if (na < nb) return -1;
  }
  return 0;
}

export async function checkLatestRelease(): Promise<ReleaseInfo> {
  const url = `https://api.github.com/repos/${GITHUB_REPO}/releases/latest`;
  const res = await fetch(url, {
    headers: {
      Accept: 'application/vnd.github+json',
    },
  });

  if (!res.ok) {
    throw new Error(`Không kiểm tra được bản cập nhật (HTTP ${res.status}).`);
  }

  const data = await res.json();
  const latestVersion: string = data?.tag_name || APP_VERSION;
  const assets: any[] = Array.isArray(data?.assets) ? data.assets : [];
  const apkAsset =
    assets.find(
      (a) =>
        typeof a?.name === 'string' &&
        a.name.toLowerCase().endsWith('.apk') &&
        a.name.toLowerCase().includes('arm64')
    ) ||
    assets.find((a) => typeof a?.name === 'string' && a.name.toLowerCase().endsWith('.apk'));

  return {
    currentVersion: APP_VERSION,
    latestVersion,
    hasUpdate: compareVersions(latestVersion, APP_VERSION) > 0,
    releaseName: data?.name || `Vocal Studio ${latestVersion}`,
    body: typeof data?.body === 'string' ? data.body : '',
    htmlUrl: data?.html_url || `https://github.com/${GITHUB_REPO}/releases`,
    apkUrl: apkAsset?.browser_download_url || null,
    apkName: apkAsset?.name || null,
    apkSize: Number(apkAsset?.size || 0),
  };
}

export interface ApkDownloadProgress {
  bytesWritten: number;
  totalBytes: number;
  ratio: number; // 0 .. 1
}

export async function downloadAndInstallApk(options: {
  release: ReleaseInfo;
  onProgress?: (progress: ApkDownloadProgress) => void;
}): Promise<'installing' | 'opened_browser'> {
  const { release, onProgress } = options;

  if (Platform.OS !== 'android' || !release.apkUrl || !release.apkName) {
    await Linking.openURL(release.htmlUrl);
    return 'opened_browser';
  }

  const destFile = new ExpoFile(Paths.cache, release.apkName);
  try {
    if (destFile.exists) {
      destFile.delete();
    }
  } catch {
    // ignore cleanup errors
  }

  const task = ExpoFile.createDownloadTask(release.apkUrl, destFile, {
    onProgress: ({ bytesWritten, totalBytes }) => {
      const denom = totalBytes > 0 ? totalBytes : release.apkSize || 1;
      onProgress?.({
        bytesWritten,
        totalBytes: denom,
        ratio: Math.max(0, Math.min(1, bytesWritten / denom)),
      });
    },
  });

  const downloaded = await task.downloadAsync();
  if (!downloaded) {
    throw new Error('Quá trình tải APK bị hủy.');
  }

  // FLAG_GRANT_READ_URI_PERMISSION (1) | FLAG_ACTIVITY_NEW_TASK (268435456)
  await IntentLauncher.startActivityAsync('android.intent.action.VIEW', {
    data: downloaded.contentUri,
    flags: 1 | 268435456,
    type: 'application/vnd.android.package-archive',
  });

  return 'installing';
}
