import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADIUS, SQUIRCLE, TOUCH, TYPE } from '../constants/theme';
import { APP_VERSION } from '../constants/version';
import { AiCapabilities, ReleaseInfo } from '../types/studio';
import { checkHealth } from '../services/api';
import {
  ApkDownloadProgress,
  checkLatestRelease,
  downloadAndInstallApk,
} from '../services/updater';
import { formatBytes } from '../utils/format';

interface SettingsPanelProps {
  serverUrl: string;
  serverOnline: boolean | null;
  aiCapabilities?: AiCapabilities;
  releaseInfo: ReleaseInfo | null;
  onSaveServer: (url: string, online: boolean, caps?: AiCapabilities) => void;
  onReleaseUpdated: (info: ReleaseInfo) => void;
}

export function SettingsPanel({
  serverUrl,
  serverOnline,
  aiCapabilities,
  releaseInfo,
  onSaveServer,
  onReleaseUpdated,
}: SettingsPanelProps) {
  const [draftUrl, setDraftUrl] = useState(serverUrl);
  const [testing, setTesting] = useState(false);
  const [serverMsg, setServerMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const [checking, setChecking] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [progress, setProgress] = useState<ApkDownloadProgress | null>(null);
  const [updateMsg, setUpdateMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    setDraftUrl(serverUrl);
  }, [serverUrl]);

  const handleTestServer = async () => {
    const clean = draftUrl.trim().replace(/\/+$/, '');
    if (!clean) return;
    setTesting(true);
    setServerMsg(null);
    try {
      const h = await checkHealth(clean);
      onSaveServer(clean, true, h.aiCapabilities);
      setServerMsg({ ok: true, text: `Đã kết nối ${h.name} (${h.version}).` });
    } catch (err: any) {
      onSaveServer(clean, false);
      setServerMsg({
        ok: false,
        text: err?.message || 'Không kết nối được. Kiểm tra IP và Wi-Fi.',
      });
    } finally {
      setTesting(false);
    }
  };

  const handleCheckUpdate = async () => {
    setChecking(true);
    setUpdateMsg(null);
    try {
      const info = await checkLatestRelease();
      onReleaseUpdated(info);
      setUpdateMsg({
        ok: true,
        text: info.hasUpdate
          ? `Có bản mới ${info.latestVersion}!`
          : `Bạn đang dùng phiên bản mới nhất (${APP_VERSION}).`,
      });
    } catch (err: any) {
      setUpdateMsg({ ok: false, text: err?.message || 'Không kiểm tra được bản cập nhật.' });
    } finally {
      setChecking(false);
    }
  };

  const handleInstallApk = async () => {
    if (!releaseInfo) return;
    setDownloading(true);
    setUpdateMsg(null);
    setProgress({ bytesWritten: 0, totalBytes: releaseInfo.apkSize || 1, ratio: 0 });
    try {
      const outcome = await downloadAndInstallApk({
        release: releaseInfo,
        onProgress: setProgress,
      });
      setUpdateMsg({
        ok: true,
        text:
          outcome === 'installing'
            ? 'Đã mở trình cài đặt Android.'
            : 'Đã mở trang GitHub Releases.',
      });
    } catch (err: any) {
      setUpdateMsg({ ok: false, text: err?.message || 'Tải APK thất bại.' });
    } finally {
      setDownloading(false);
    }
  };

  const pct = progress ? Math.round(progress.ratio * 100) : 0;

  return (
    <View style={styles.container}>
      <Text style={styles.pageTitle}>Cài đặt</Text>
      <Text style={styles.pageSub}>Quản lý kết nối máy chủ FFmpeg và cập nhật ứng dụng.</Text>

      {/* Server Section */}
      <Text style={styles.sectionHeader}>MÁY CHỦ XỬ LÝ AUDIO / VIDEO</Text>
      <View style={styles.groupCard}>
        <View style={styles.statusRow}>
          <View style={styles.statusLeft}>
            <View
              style={[
                styles.dot,
                {
                  backgroundColor:
                    serverOnline === true
                      ? COLORS.success
                      : serverOnline === false
                        ? COLORS.recordRed
                        : COLORS.warning,
                },
              ]}
            />
            <Text style={styles.rowLabel}>
              {serverOnline === true
                ? 'Đã kết nối'
                : serverOnline === false
                  ? 'Chưa kết nối'
                  : 'Đang kiểm tra'}
            </Text>
          </View>
          <Text style={styles.monoMeta}>
            {aiCapabilities?.vocalSeparation === 'demucs' ? 'AI Demucs' : 'Smart DSP'}
          </Text>
        </View>

        <Text style={styles.inputLabel}>Địa chỉ Server URL</Text>
        <TextInput
          value={draftUrl}
          onChangeText={setDraftUrl}
          placeholder={Platform.OS === 'web' ? 'http://localhost:4000' : 'http://192.168.1.10:4000'}
          placeholderTextColor={COLORS.labelTertiary}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          style={styles.input}
        />

        <Pressable
          onPress={handleTestServer}
          disabled={testing}
          style={({ pressed }) => [
            styles.primaryBtn,
            testing && { opacity: 0.7 },
            pressed && { opacity: 0.85 },
          ]}
        >
          {testing ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Ionicons name="wifi-outline" size={18} color="#FFFFFF" />
          )}
          <Text style={styles.primaryBtnText}>
            {testing ? 'Đang kiểm tra...' : 'Lưu & Kiểm tra kết nối'}
          </Text>
        </Pressable>

        {serverMsg ? (
          <Text style={[styles.msgText, { color: serverMsg.ok ? COLORS.success : COLORS.dangerText }]}>
            {serverMsg.text}
          </Text>
        ) : null}
      </View>

      {/* Update Section */}
      <Text style={styles.sectionHeader}>CẬP NHẬT ỨNG DỤNG</Text>
      <View style={styles.groupCard}>
        <View style={styles.verRow}>
          <View>
            <Text style={styles.rowLabel}>Phiên bản hiện tại</Text>
            <Text style={styles.rowSub}>
              Mới nhất trên GitHub: {releaseInfo?.latestVersion || '—'}
            </Text>
          </View>
          <Text style={styles.verMono}>{APP_VERSION}</Text>
        </View>

        {downloading && progress ? (
          <View style={styles.progressWrap}>
            <View style={styles.barBg}>
              <View style={[styles.barFill, { width: `${pct}%` }]} />
            </View>
            <Text style={styles.progressText}>
              {pct}% · {formatBytes(progress.bytesWritten)} / {formatBytes(progress.totalBytes)}
            </Text>
          </View>
        ) : null}

        <View style={styles.btnRow}>
          <Pressable
            onPress={handleCheckUpdate}
            disabled={checking || downloading}
            style={({ pressed }) => [
              styles.secondaryBtn,
              (checking || downloading) && { opacity: 0.6 },
              pressed && { opacity: 0.8 },
            ]}
          >
            {checking ? (
              <ActivityIndicator size="small" color={COLORS.label} />
            ) : (
              <Ionicons name="refresh-outline" size={18} color={COLORS.label} />
            )}
            <Text style={styles.secondaryBtnText}>Kiểm tra</Text>
          </Pressable>

          <Pressable
            onPress={handleInstallApk}
            disabled={!releaseInfo || downloading}
            style={({ pressed }) => [
              styles.primaryBtnFlex,
              (!releaseInfo || downloading) && { opacity: 0.55 },
              pressed && { opacity: 0.85 },
            ]}
          >
            {downloading ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Ionicons name="download-outline" size={18} color="#FFFFFF" />
            )}
            <Text style={styles.primaryBtnText}>
              {Platform.OS === 'android'
                ? releaseInfo?.hasUpdate
                  ? `Cài ${releaseInfo.latestVersion}`
                  : 'Tải lại APK'
                : 'Releases'}
            </Text>
          </Pressable>
        </View>

        {updateMsg ? (
          <Text style={[styles.msgText, { color: updateMsg.ok ? COLORS.labelSecondary : COLORS.dangerText }]}>
            {updateMsg.text}
          </Text>
        ) : null}
      </View>

      <Text style={styles.hintFooter}>
        Chạy lệnh <Text style={styles.monoInline}>npm start</Text> trên máy tính cùng Wi-Fi để bật máy chủ xử lý FFmpeg miễn phí.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingTop: 4,
  },
  pageTitle: {
    ...TYPE.title2,
    color: COLORS.label,
    marginBottom: 4,
  },
  pageSub: {
    ...TYPE.subheadline,
    color: COLORS.labelSecondary,
    marginBottom: 18,
  },
  sectionHeader: {
    ...TYPE.caption,
    color: COLORS.labelTertiary,
    fontWeight: '600',
    letterSpacing: 0.5,
    marginBottom: 8,
    marginLeft: 4,
  },
  groupCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.hairline,
    padding: 14,
    marginBottom: 20,
    ...SQUIRCLE,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 12,
    marginBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.hairline,
  },
  statusLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dot: {
    width: 9,
    height: 9,
    borderRadius: 5,
  },
  rowLabel: {
    ...TYPE.body,
    color: COLORS.label,
    fontWeight: '500',
  },
  rowSub: {
    ...TYPE.caption,
    color: COLORS.labelSecondary,
    marginTop: 2,
  },
  monoMeta: {
    ...TYPE.caption,
    ...TYPE.mono,
    color: COLORS.accent,
    fontWeight: '600',
  },
  inputLabel: {
    ...TYPE.caption,
    color: COLORS.labelSecondary,
    marginBottom: 6,
  },
  input: {
    ...TYPE.callout,
    ...TYPE.mono,
    minHeight: TOUCH.minSize,
    backgroundColor: COLORS.stage,
    borderRadius: RADIUS.control,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.hairlineStrong,
    paddingHorizontal: 12,
    color: COLORS.label,
    marginBottom: 12,
    ...SQUIRCLE,
  },
  primaryBtn: {
    minHeight: TOUCH.minSize,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.accentFill,
    borderRadius: RADIUS.control,
    ...SQUIRCLE,
  },
  primaryBtnFlex: {
    flex: 1,
    minHeight: TOUCH.minSize,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.accentFill,
    borderRadius: RADIUS.control,
    paddingHorizontal: 14,
    ...SQUIRCLE,
  },
  primaryBtnText: {
    ...TYPE.subheadline,
    color: '#FFFFFF',
    fontWeight: '600',
  },
  verRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  verMono: {
    ...TYPE.headline,
    ...TYPE.mono,
    color: COLORS.accent,
  },
  progressWrap: {
    marginBottom: 12,
  },
  barBg: {
    height: 4,
    borderRadius: 2,
    backgroundColor: '#3A3A3C',
    overflow: 'hidden',
    marginBottom: 6,
  },
  barFill: {
    height: '100%',
    borderRadius: 2,
    backgroundColor: COLORS.accent,
  },
  progressText: {
    ...TYPE.caption,
    ...TYPE.mono,
    color: COLORS.labelSecondary,
    textAlign: 'center',
  },
  btnRow: {
    flexDirection: 'row',
    gap: TOUCH.gap,
  },
  secondaryBtn: {
    minHeight: TOUCH.minSize,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 14,
    borderRadius: RADIUS.control,
    backgroundColor: COLORS.surfaceElevated,
    ...SQUIRCLE,
  },
  secondaryBtnText: {
    ...TYPE.subheadline,
    color: COLORS.label,
    fontWeight: '600',
  },
  msgText: {
    ...TYPE.footnote,
    marginTop: 10,
  },
  hintFooter: {
    ...TYPE.footnote,
    color: COLORS.labelTertiary,
    textAlign: 'center',
    lineHeight: 19,
  },
  monoInline: {
    ...TYPE.mono,
    color: COLORS.labelSecondary,
  },
});
