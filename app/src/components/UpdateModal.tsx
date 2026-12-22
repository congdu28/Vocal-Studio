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
import { COLORS, RADIUS, SQUIRCLE, TOUCH, TYPE } from '../constants/theme';
import { APP_VERSION } from '../constants/version';
import { ReleaseInfo } from '../types/studio';
import { formatBytes } from '../utils/format';
import {
  ApkDownloadProgress,
  checkLatestRelease,
  downloadAndInstallApk,
} from '../services/updater';
import { GlassSurface } from './GlassSurface';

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
    if (visible && !release) void handleCheck();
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
          ? 'Đã mở trình cài đặt Android.'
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
        <GlassSurface strong intensity={85} style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.title}>Cập nhật ứng dụng</Text>
            <Pressable
              onPress={onClose}
              disabled={downloading}
              style={styles.closeBtn}
            >
              <Ionicons name="close" size={22} color={COLORS.labelSecondary} />
            </Pressable>
          </View>

          <View style={styles.versionRow}>
            <View style={styles.verBox}>
              <Text style={styles.verLabel}>Đang cài</Text>
              <Text style={styles.verValue}>{APP_VERSION}</Text>
            </View>
            <Ionicons name="arrow-forward" size={18} color={COLORS.labelTertiary} />
            <View style={[styles.verBox, release?.hasUpdate && styles.verBoxNew]}>
              <Text style={styles.verLabel}>Mới nhất</Text>
              <Text style={[styles.verValue, release?.hasUpdate && { color: COLORS.accent }]}>
                {checking ? '...' : release?.latestVersion || '—'}
              </Text>
            </View>
          </View>

          {release?.body ? (
            <ScrollView style={styles.notesScroll} nestedScrollEnabled>
              <Text style={styles.notesBody}>{release.body.trim()}</Text>
            </ScrollView>
          ) : null}

          {release?.apkName ? (
            <Text style={styles.apkMeta}>
              {release.apkName}
              {release.apkSize > 0 ? ` · ${formatBytes(release.apkSize)}` : ''}
            </Text>
          ) : null}

          {downloading && progress ? (
            <View style={styles.progressBox}>
              <View style={styles.progressBarBg}>
                <View style={[styles.progressBarFill, { width: `${pct}%` }]} />
              </View>
              <Text style={styles.progressText}>
                {pct}% · {formatBytes(progress.bytesWritten)} / {formatBytes(progress.totalBytes)}
              </Text>
            </View>
          ) : null}

          {statusText ? <Text style={styles.infoText}>{statusText}</Text> : null}
          {errorText ? <Text style={styles.errText}>{errorText}</Text> : null}

          <View style={styles.actions}>
            <Pressable
              onPress={handleCheck}
              disabled={checking || downloading}
              style={styles.btnSecondary}
            >
              <Text style={styles.btnSecondaryText}>Kiểm tra</Text>
            </Pressable>

            <Pressable
              onPress={handleInstall}
              disabled={!release || downloading || checking}
              style={styles.btnPrimary}
            >
              {downloading ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Ionicons name="download-outline" size={18} color="#FFFFFF" />
              )}
              <Text style={styles.btnPrimaryText}>
                {Platform.OS === 'android'
                  ? release?.hasUpdate
                    ? 'Tải & Cài đặt'
                    : 'Tải lại APK'
                  : 'Mở Releases'}
              </Text>
            </Pressable>
          </View>
        </GlassSurface>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 18,
  },
  sheet: {
    width: '100%',
    maxWidth: 440,
    borderRadius: RADIUS.sheet,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.hairlineStrong,
    padding: 18,
    ...SQUIRCLE,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  title: {
    ...TYPE.headline,
    color: COLORS.label,
  },
  closeBtn: {
    width: TOUCH.minSize,
    height: TOUCH.minSize,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  versionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: TOUCH.gap,
    marginBottom: 14,
  },
  verBox: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.hairline,
    paddingVertical: 12,
    alignItems: 'center',
    ...SQUIRCLE,
  },
  verBoxNew: {
    borderColor: COLORS.accentBorder,
    backgroundColor: COLORS.accentSoft,
  },
  verLabel: {
    ...TYPE.caption,
    color: COLORS.labelTertiary,
    marginBottom: 2,
  },
  verValue: {
    ...TYPE.title2,
    ...TYPE.mono,
    color: COLORS.label,
  },
  notesScroll: {
    maxHeight: 140,
    backgroundColor: COLORS.stage,
    borderRadius: RADIUS.control,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.hairline,
    padding: 12,
    marginBottom: 10,
    ...SQUIRCLE,
  },
  notesBody: {
    ...TYPE.footnote,
    color: COLORS.labelSecondary,
    lineHeight: 19,
  },
  apkMeta: {
    ...TYPE.caption,
    ...TYPE.mono,
    color: COLORS.labelTertiary,
    marginBottom: 12,
  },
  progressBox: {
    marginBottom: 12,
  },
  progressBarBg: {
    height: 4,
    borderRadius: 2,
    backgroundColor: '#3A3A3C',
    overflow: 'hidden',
    marginBottom: 6,
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 2,
    backgroundColor: COLORS.accent,
  },
  progressText: {
    ...TYPE.caption,
    ...TYPE.mono,
    color: COLORS.accent,
    textAlign: 'center',
  },
  infoText: {
    ...TYPE.footnote,
    color: COLORS.labelSecondary,
    marginBottom: 12,
  },
  errText: {
    ...TYPE.footnote,
    color: COLORS.dangerText,
    marginBottom: 12,
  },
  actions: {
    flexDirection: 'row',
    gap: TOUCH.gap,
  },
  btnSecondary: {
    minHeight: TOUCH.minSize,
    paddingHorizontal: 18,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.glassPill,
    borderWidth: 1,
    borderColor: COLORS.hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnSecondaryText: {
    ...TYPE.subheadline,
    color: COLORS.label,
    fontWeight: '600',
  },
  btnPrimary: {
    flex: 1,
    minHeight: TOUCH.minSize,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.accentFill,
  },
  btnPrimaryText: {
    ...TYPE.subheadline,
    color: '#FFFFFF',
    fontWeight: '600',
  },
});
