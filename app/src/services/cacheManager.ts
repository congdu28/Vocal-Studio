import { Platform } from 'react-native';
import { Directory, File as ExpoFile, Paths } from 'expo-file-system';

const MANAGED_PREFIXES = [
  'preview_',
  'vocal_studio_',
  'separated_',
  'wf_',
  'mixed_',
  'viz_',
  'rt_',
  'vframe_',
  'text_',
  'upload_',
  'Vocal-Studio-',
];

export interface CacheStats {
  fileCount: number;
  totalBytes: number;
}

export interface CacheCleanupResult {
  deletedCount: number;
  freedBytes: number;
}

function isManagedFile(name: string): boolean {
  return MANAGED_PREFIXES.some((prefix) => name.startsWith(prefix));
}

function listManagedFiles(): ExpoFile[] {
  if (Platform.OS === 'web') return [];
  try {
    const cacheDir = new Directory(Paths.cache);
    const entries = cacheDir.list();
    return entries.filter(
      (entry): entry is ExpoFile => entry instanceof ExpoFile && isManagedFile(entry.name)
    );
  } catch {
    return [];
  }
}

export async function getStudioCacheStats(): Promise<CacheStats> {
  if (Platform.OS === 'web') return { fileCount: 0, totalBytes: 0 };
  const files = listManagedFiles();
  let totalBytes = 0;
  for (const file of files) {
    try {
      totalBytes += Number(file.size || 0);
    } catch {
      // ignore
    }
  }
  return { fileCount: files.length, totalBytes };
}

/**
 * Tự động xóa file tạm của Vocal Studio cũ hơn maxAgeMs (mặc định 24 giờ).
 * Chỉ xóa các prefix do Vocal Studio tạo, không đụng tới file gốc người dùng chọn.
 */
export async function cleanupOldStudioCache(
  maxAgeMs = 24 * 60 * 60 * 1000
): Promise<CacheCleanupResult> {
  if (Platform.OS === 'web') return { deletedCount: 0, freedBytes: 0 };
  const now = Date.now();
  const files = listManagedFiles();
  let deletedCount = 0;
  let freedBytes = 0;

  for (const file of files) {
    try {
      const rawMtime = file.modificationTime;
      if (rawMtime == null) continue;
      const mtimeMs = rawMtime < 1e12 ? rawMtime * 1000 : rawMtime;
      if (now - mtimeMs > maxAgeMs) {
        const size = Number(file.size || 0);
        file.delete();
        deletedCount += 1;
        freedBytes += size;
      }
    } catch {
      // ignore busy files
    }
  }
  return { deletedCount, freedBytes };
}

/**
 * Xóa toàn bộ file tạm do Vocal Studio sinh ra trong bộ nhớ đệm.
 */
export async function clearAllStudioCache(): Promise<CacheCleanupResult> {
  if (Platform.OS === 'web') return { deletedCount: 0, freedBytes: 0 };
  const files = listManagedFiles();
  let deletedCount = 0;
  let freedBytes = 0;

  for (const file of files) {
    try {
      const size = Number(file.size || 0);
      file.delete();
      deletedCount += 1;
      freedBytes += size;
    } catch {
      // ignore
    }
  }
  return { deletedCount, freedBytes };
}
