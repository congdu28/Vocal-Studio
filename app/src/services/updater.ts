import { Linking, Platform } from 'react-native';
import { File as ExpoFile, Paths } from 'expo-file-system';
import * as IntentLauncher from 'expo-intent-launcher';
import { APP_VERSION } from '../constants/version';
import {
  ReleaseChangeItem,
  ReleaseChangeKind,
  ReleaseInfo,
  ReleaseVersionNotes,
} from '../types/studio';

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

export function formatReleaseDate(iso?: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

function stripInlineMarkdown(input: string): string {
  return input
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    // Only strip single-asterisk italic in word boundaries so literals like "*/*" stay intact
    .replace(/(^|[\s(])\*([^*\s][^*]*?[^*\s]|[^*\s/])\*(?=$|[\s.,;:!?)])/g, '$1$2')
    .replace(/\s+/g, ' ')
    .trim();
}

function classifyChangeKind(text: string): ReleaseChangeKind {
  if (/sửa|fix|lỗi|khắc phục|chống lỗi|đúng mức/i.test(text)) return 'fix';
  if (/tối ưu|cải thiện|nâng cấp|giao diện|mượt|nhanh|gọn|rõ ràng/i.test(text)) return 'improve';
  if (/thêm|mới|hỗ trợ|chọn|chỉnh|bộ lọc|chữ|tỉ lệ|tốc độ|xuất|thu âm|tách/i.test(text)) return 'feat';
  return 'general';
}

/**
 * Tách riêng danh sách thay đổi có cấu trúc từ nội dung GitHub Release,
 * tự động loại bỏ đoạn giới thiệu cố định, hướng dẫn cài đặt và ký tự Markdown thô.
 */
export function parseReleaseChangelog(rawBody?: string | null): ReleaseChangeItem[] {
  if (!rawBody) return [];
  let source = rawBody.replace(/\r\n/g, '\n');

  const startMarker = '<!-- CHANGELOG_START -->';
  const endMarker = '<!-- CHANGELOG_END -->';
  const startIdx = source.indexOf(startMarker);
  const endIdx = source.indexOf(endMarker);

  if (startIdx >= 0 && endIdx > startIdx) {
    source = source.slice(startIdx + startMarker.length, endIdx).trim();
  } else {
    source = source.replace(/<details>[\s\S]*?<\/details>/gi, '');
  }

  const lines = source.split('\n');
  const contentLines: string[] = [];
  let inIgnoredSection = false;

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (/^#{1,6}\s+/.test(trimmed)) {
      if (/(cách cài đặt|hướng dẫn cài đặt|installation|install|tải về|assets)/i.test(trimmed)) {
        inIgnoredSection = true;
      } else {
        inIgnoredSection = false;
      }
      continue;
    }
    if (inIgnoredSection) continue;
    if (!trimmed) continue;
    if (/^---+$/.test(trimmed)) continue;
    if (/^Bản cài đặt Android APK/i.test(trimmed)) continue;
    if (/^\d+\.\s*(Tải file|Mở file APK|Chọn video|Toàn bộ xử lý)/i.test(trimmed)) continue;
    contentLines.push(rawLine);
  }

  const items: ReleaseChangeItem[] = [];
  const plainLines: string[] = [];

  for (const rawLine of contentLines) {
    const bulletMatch = rawLine.match(/^(\s*)[-*•]\s+(.*)$/);
    if (!bulletMatch) {
      const cleaned = stripInlineMarkdown(rawLine);
      if (cleaned) plainLines.push(cleaned);
      continue;
    }

    const indent = bulletMatch[1].length;
    const rawContent = bulletMatch[2].trim();
    if (!rawContent) continue;

    if (indent >= 2 && items.length > 0) {
      const subText = stripInlineMarkdown(rawContent);
      if (subText) {
        const last = items[items.length - 1];
        if (!last.subItems) last.subItems = [];
        last.subItems.push(subText);
      }
      continue;
    }

    const boldTitleMatch = rawContent.match(/^\*\*(.+?)\*\*\s*[:：\-–—]?\s*(.*)$/);
    let title: string | undefined;
    let text: string;

    if (boldTitleMatch && boldTitleMatch[2].trim().length > 0) {
      title = stripInlineMarkdown(boldTitleMatch[1]).replace(/[:：\-–—]\s*$/, '').trim();
      text = stripInlineMarkdown(boldTitleMatch[2]);
    } else {
      title = undefined;
      text = stripInlineMarkdown(rawContent);
    }

    if (!title && !text) continue;
    items.push({
      title,
      text,
      kind: classifyChangeKind(`${title || ''} ${text}`),
    });
  }

  if (items.length === 0 && plainLines.length > 0) {
    return plainLines.map((text) => ({
      text,
      kind: 'general',
    }));
  }

  return items;
}

function buildReleaseInfo(validReleases: any[]): ReleaseInfo {
  const latest = validReleases[0];
  const latestVersion: string = latest?.tag_name || APP_VERSION;
  const assets: any[] = Array.isArray(latest?.assets) ? latest.assets : [];
  const apkAsset =
    assets.find(
      (a) =>
        typeof a?.name === 'string' &&
        a.name.toLowerCase().endsWith('.apk') &&
        a.name.toLowerCase().includes('arm64')
    ) ||
    assets.find((a) => typeof a?.name === 'string' && a.name.toLowerCase().endsWith('.apk'));

  const hasUpdate = compareVersions(latestVersion, APP_VERSION) > 0;
  const noteSources = hasUpdate
    ? validReleases
        .filter((r) => typeof r?.tag_name === 'string' && compareVersions(r.tag_name, APP_VERSION) > 0)
        .slice(0, 5)
    : [latest];

  const changelog: ReleaseVersionNotes[] = noteSources
    .filter(Boolean)
    .map((r) => ({
      version: r.tag_name || latestVersion,
      publishedAt: typeof r.published_at === 'string' ? r.published_at : null,
      items: parseReleaseChangelog(typeof r.body === 'string' ? r.body : ''),
    }));

  return {
    currentVersion: APP_VERSION,
    latestVersion,
    hasUpdate,
    releaseName: latest?.name || `Vocal Studio ${latestVersion}`,
    body: typeof latest?.body === 'string' ? latest.body : '',
    htmlUrl: latest?.html_url || `https://github.com/${GITHUB_REPO}/releases`,
    apkUrl: apkAsset?.browser_download_url || null,
    apkName: apkAsset?.name || null,
    apkSize: Number(apkAsset?.size || 0),
    publishedAt: typeof latest?.published_at === 'string' ? latest.published_at : null,
    changelog,
  };
}

export async function checkLatestRelease(): Promise<ReleaseInfo> {
  const headers = {
    Accept: 'application/vnd.github+json',
  };

  try {
    const listRes = await fetch(
      `https://api.github.com/repos/${GITHUB_REPO}/releases?per_page=8`,
      { headers }
    );
    if (listRes.ok) {
      const listData = await listRes.json();
      if (Array.isArray(listData)) {
        const validReleases = listData.filter(
          (r) => r && !r.draft && !r.prerelease && typeof r.tag_name === 'string'
        );
        if (validReleases.length > 0) {
          return buildReleaseInfo(validReleases);
        }
      }
    }
  } catch {
    // Fallback to /releases/latest below
  }

  const res = await fetch(`https://api.github.com/repos/${GITHUB_REPO}/releases/latest`, {
    headers,
  });

  if (!res.ok) {
    throw new Error(`Không kiểm tra được bản cập nhật (HTTP ${res.status}).`);
  }

  const data = await res.json();
  return buildReleaseInfo([data]);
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
