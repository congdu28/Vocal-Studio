import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../constants/theme';
import { APP_VERSION } from '../constants/version';
import { ReleaseInfo } from '../types/studio';
import { formatBytes } from '../utils/format';
import {
  ApkDownloadProgress,
  checkLatestRelease,
  downloadAndInstallApk,
} from '../services/updater';

interface UpdateModalProps {
  visible: boolean;
  initialRelease: ReleaseInfo | null;
  onClose: () => void;
  onReleaseUpdated: (release: ReleaseInfo) => void;
}

export function UpdateModal({
  visible,
  initialRelease,
  onClose,
  onReleaseUpdated,
}: UpdateModalProps) {
  const [release, setRelease] = useState<ReleaseInfo | null>(initialRelease);
  const [checking, setChecking] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [progress, setProgress] = useState<ApkDownloadProgress | null>(null);
  const [statusText, setStatusText] = useState<string | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);

  useEffect(() => {
    setRelease(initialRelease);
  }, [initialRelease]);

  useEffect(() => {
    if (visible && !release) {
      handleCheck();
    }
    if (visible) {
      setErrorText(null);
      setStatusText(null);
    }
  }, [visible]);

  const handleCheck = async () => {
    setChecking(true);
    setErrorText(null);
    setStatusText(null);
    try {
      const info = await checkLatestRelease();
      setRelease(info);
      onReleaseUpdated(info);
      if (!info.hasUpdate) {
        setStatusText(`Bạn đang dùng phiên bản mới nhất (${APP_VERSION}).`);
      }
    } catch (err: any) {
      setErrorText(err?.message || 'Không kiểm tra được bản cập nhật.');
    } finally {
      setChecking(false);
    }
  };

  const handleInstall = async () => {
    if (!release) return;
    setDownloading(true);
    setErrorText(null);
    setStatusText(null);
    setProgress({ bytesWritten: 0, totalBytes: release.apkSize || 1, ratio: 0 });
    try {
      const outcome = await downloadAndInstallApk({
        release,
        onProgress: (p) => setProgress(p),
      });
      setStatusText(
        outcome === 'installing'
          ? 'Đã mở trình cài đặt Android! Nếu máy hỏi quyền, hãy bật "Cho phép cài từ nguồn này".'
          : 'Đã mở trang GitHub Releases trên trình duyệt.'
      );
    } catch (err: any) {
      setErrorText(err?.message || 'Tải hoặc cài đặt APK thất bại.');
    } finally {
      setDownloading(false);
    }
  };

  const pct = progress ? Math.round(progress.ratio * 100) : 0;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View style={styles.titleRow}>
              <Ionicons name="cloud-download-outline" size={20} color={COLORS.cyan} />
              <Text style={styles.title}>Cập nhật Vocal Studio</Text>
            </View>
            <Pressable onPress={onClose} disabled={downloading} hitSlop={8}>
              <Ionicons name="close" size={22} color={COLORS.textSecondary} />
            </Pressable>
          </View>

          <View style={styles.versionRow}>
            <View style={styles.verBox}>
              <Text style={styles.verLabel}>Đang cài</Text>
              <Text style={styles.verValue}>{APP_VERSION}</Text>
            </View>
            <Ionicons name="arrow-forward" size={18} color={COLORS.textMuted} />
            <View style={[styles.verBox, release?.hasUpdate && styles.verBoxNew]}>
              <Text style={styles.verLabel}>Mới nhất</Text>
              <Text
                style={[
                  styles.verValue,
                  release?.hasUpdate && { color: COLORS.success },
                ]}
              >
                {checking ? '...' : release?.latestVersion || '—'}
              </Text>
            </View>
          </View>

          {release?.hasUpdate ? (
            <View style={styles.badgeNew}>
              <Ionicons name="sparkles" size={14} color="#052E16" />
              <Text style={styles.badgeNewText}>
                Có bản cập nhật mới {release.latestVersion}!
              </Text>
            </View>
          ) : null}

          {release?.body ? (
            <ScrollView style={styles.notesScroll} nestedScrollEnabled>
              <Text style={styles.notesTitle}>Nội dung bản {release.latestVersion}:</Text>
              <Text style={styles.notesBody}>{release.body.trim()}</Text>
            </ScrollView>
          ) : null}

          {release?.apkName ? (
            <Text style={styles.apkMeta}>
              Gói cài đặt: {release.apkName}
              {release.apkSize > 0 ? ` • ${formatBytes(release.apkSize)}` : ''}
            </Text>
          ) : null}

          {downloading && progress ? (
            <View style={styles.progressBox}>
              <View style={styles.progressBarBg}>
                <View style={[styles.progressBarFill, { width: `${pct}%` }]} />
              </View>
              <Text style={styles.progressText}>
                Đang tải APK: {pct}% ({formatBytes(progress.bytesWritten)} /{' '}
                {formatBytes(progress.totalBytes)})
              </Text>
            </View>
          ) : null}

          {statusText ? (
            <View style={styles.infoBox}>
              <Ionicons name="information-circle" size={17} color={COLORS.cyan} />
              <Text style={styles.infoText}>{statusText}</Text>
            </View>
          ) : null}

          {errorText ? (
            <View style={styles.errBox}>
              <Ionicons name="alert-circle" size={17} color={COLORS.danger} />
              <Text style={styles.errText}>{errorText}</Text>
            </View>
          ) : null}

          <View style={styles.actions}>
            <Pressable
              onPress={handleCheck}
              disabled={checking || downloading}
              style={({ pressed }) => [
                styles.btnSecondary,
                (checking || downloading) && { opacity: 0.6 },
                pressed && { opacity: 0.8 },
              ]}
            >
              {checking ? (
                <ActivityIndicator size="small" color={COLORS.text} />
              ) : (
                <Ionicons name="refresh" size={15} color={COLORS.text} />
              )}
              <Text style={styles.btnSecondaryText}>Kiểm tra</Text>
            </Pressable>

            <Pressable
              onPress={handleInstall}
              disabled={!release || downloading || checking}
              style={({ pressed }) => [
                styles.btnPrimary,
                (!release || downloading || checking) && { opacity: 0.6 },
                pressed && { opacity: 0.85 },
              ]}
            >
              {downloading ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Ionicons name="download-outline" size={17} color="#FFFFFF" />
              )}
              <Text style={styles.btnPrimaryText}>
                {Platform.OS === 'android'
                  ? release?.hasUpdate
                    ? 'Tải & Cài đặt ngay'
                    : 'Tải lại APK mới nhất'
                  : 'Mở trang Releases'}
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(5, 7, 14, 0.82)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 18,
  },
  sheet: {
    width: '100%',
    maxWidth: 460,
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    padding: 18,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    color: COLORS.text,
    fontSize: 16.5,
    fontWeight: '700',
  },
  versionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
    marginBottom: 12,
  },
  verBox: {
    flex: 1,
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingVertical: 10,
    alignItems: 'center',
  },
  verBoxNew: {
    borderColor: 'rgba(34, 197, 94, 0.5)',
    backgroundColor: 'rgba(34, 197, 94, 0.1)',
  },
  verLabel: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '600',
    marginBottom: 2,
  },
  verValue: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: '800',
  },
  badgeNew: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.success,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 99,
    alignSelf: 'center',
    marginBottom: 12,
  },
  badgeNewText: {
    color: '#052E16',
    fontSize: 12.5,
    fontWeight: '800',
  },
  notesScroll: {
    maxHeight: 150,
    backgroundColor: '#0E1220',
    borderRadius: 11,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 11,
    marginBottom: 10,
  },
  notesTitle: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 4,
  },
  notesBody: {
    color: COLORS.textSecondary,
    fontSize: 12,
    lineHeight: 17,
  },
  apkMeta: {
    color: COLORS.textMuted,
    fontSize: 11.5,
    marginBottom: 12,
  },
  progressBox: {
    marginBottom: 12,
  },
  progressBarBg: {
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.surfaceHover,
    overflow: 'hidden',
    marginBottom: 6,
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 4,
    backgroundColor: COLORS.cyan,
  },
  progressText: {
    color: COLORS.cyan,
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
  infoBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(56, 189, 248, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.35)',
    padding: 10,
    borderRadius: 10,
    marginBottom: 12,
  },
  infoText: {
    flex: 1,
    color: '#BAE6FD',
    fontSize: 12,
    lineHeight: 17,
  },
  errBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.35)',
    padding: 10,
    borderRadius: 10,
    marginBottom: 12,
  },
  errText: {
    flex: 1,
    color: '#FCA5A5',
    fontSize: 12,
    lineHeight: 17,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
  },
  btnSecondary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 11,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  btnSecondaryText: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '600',
  },
  btnPrimary: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 11,
    backgroundColor: COLORS.primary,
  },
  btnPrimaryText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
  },
});
