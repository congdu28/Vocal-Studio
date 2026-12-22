import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { COLORS, RADIUS, SQUIRCLE, TOUCH, TYPE } from '../constants/theme';
import { APP_VERSION } from '../constants/version';
import {
  ReleaseChangeKind,
  ReleaseInfo,
  ReleaseVersionNotes,
} from '../types/studio';
import { formatBytes } from '../utils/format';
import {
  ApkDownloadProgress,
  checkLatestRelease,
  downloadAndInstallApk,
  formatReleaseDate,
  parseReleaseChangelog,
} from '../services/updater';
import { GlassSurface } from './GlassSurface';

interface UpdateModalProps {
  visible: boolean;
  initialRelease: ReleaseInfo | null;
  onClose: () => void;
  onReleaseUpdated: (release: ReleaseInfo) => void;
}

const CHANGE_ICON_META: Record<
  ReleaseChangeKind,
  {
    icon: keyof typeof Ionicons.glyphMap;
    color: string;
    bg: string;
  }
> = {
  feat: {
    icon: 'sparkles',
    color: COLORS.accent,
    bg: COLORS.accentSoft,
  },
  fix: {
    icon: 'checkmark-circle',
    color: COLORS.success,
    bg: COLORS.successSoft,
  },
  improve: {
    icon: 'flash',
    color: COLORS.warning,
    bg: COLORS.warningSoft,
  },
  general: {
    icon: 'ellipse',
    color: COLORS.accent,
    bg: COLORS.accentSoft,
  },
};

export function UpdateModal({
  visible,
  initialRelease,
  onClose,
  onReleaseUpdated,
}: UpdateModalProps) {
  const insets = useSafeAreaInsets();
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

  const handleOpenGitHub = () => {
    if (!release?.htmlUrl) return;
    void Linking.openURL(release.htmlUrl);
  };

  const pct = progress ? Math.round(progress.ratio * 100) : 0;
  const hasUpdate = Boolean(release?.hasUpdate);
  const isUpToDate = Boolean(release && !release.hasUpdate);
  const formattedDate = formatReleaseDate(release?.publishedAt);

  const versionGroups: ReleaseVersionNotes[] = release
    ? release.changelog && release.changelog.length > 0
      ? release.changelog
      : [
          {
            version: release.latestVersion,
            publishedAt: release.publishedAt || null,
            items: parseReleaseChangelog(release.body),
          },
        ]
    : [];

  const totalItems = versionGroups.reduce((sum, g) => sum + g.items.length, 0);

  const heroTitle = hasUpdate
    ? 'Có bản cập nhật mới'
    : isUpToDate
      ? 'Đã là bản mới nhất'
      : 'Cập nhật ứng dụng';

  const heroSub = formattedDate
    ? `Phát hành ${formattedDate}`
    : 'Kiểm tra trực tiếp từ GitHub Releases';

  const primaryCta =
    Platform.OS === 'android'
      ? hasUpdate
        ? `Cập nhật ${release?.latestVersion || ''}`
        : 'Tải lại APK'
      : 'Mở GitHub Releases';

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={() => {
        if (!downloading) onClose();
      }}
    >
      <View style={styles.backdrop}>
        <Pressable
          style={styles.dismissArea}
          disabled={downloading}
          onPress={onClose}
        />

        <View style={styles.sheetOuter}>
          <GlassSurface
            strong
            intensity={88}
            variant="sheet"
            style={[
              styles.sheet,
              { paddingBottom: Math.max(insets.bottom, 20) },
            ]}
          >
            {/* Subtle top ambient blue glow */}
            <LinearGradient
              colors={
                hasUpdate
                  ? ['rgba(10, 132, 255, 0.16)', 'rgba(94, 92, 230, 0.06)', 'rgba(0, 0, 0, 0)']
                  : ['rgba(50, 215, 75, 0.10)', 'rgba(0, 0, 0, 0)', 'rgba(0, 0, 0, 0)']
              }
              locations={[0, 0.45, 1]}
              style={styles.topGlow}
              pointerEvents="none"
            />

            <View style={styles.grabberWrap}>
              <View style={styles.grabber} />
            </View>

            {/* Hero Header */}
            <View style={styles.header}>
              {hasUpdate || !release ? (
                <LinearGradient
                  colors={['#0A84FF', '#5E5CE6']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.heroEmblem}
                >
                  <Ionicons name="sparkles" size={21} color="#FFFFFF" />
                </LinearGradient>
              ) : (
                <View style={[styles.heroEmblem, styles.heroEmblemOk]}>
                  <Ionicons name="checkmark-circle" size={23} color={COLORS.success} />
                </View>
              )}

              <View style={styles.headerTextWrap}>
                <Text style={styles.title} numberOfLines={1}>
                  {heroTitle}
                </Text>
                <Text style={styles.subtitle} numberOfLines={1}>
                  {heroSub}
                </Text>
              </View>

              <Pressable
                onPress={onClose}
                disabled={downloading}
                accessibilityLabel="Đóng hộp thoại cập nhật"
                style={({ pressed }) => [
                  styles.closeBtn,
                  downloading && { opacity: 0.45 },
                  pressed && { opacity: 0.7 },
                ]}
              >
                <Ionicons name="close" size={19} color={COLORS.labelSecondary} />
              </Pressable>
            </View>

            {/* Unified Version Comparison Capsule */}
            <View style={styles.versionCapsule}>
              <View style={styles.verCol}>
                <Text style={styles.verLabel}>HIỆN TẠI</Text>
                <Text style={styles.verCurrent}>{APP_VERSION}</Text>
              </View>

              <View style={[styles.verArrowBadge, hasUpdate && styles.verArrowBadgeActive]}>
                <Ionicons
                  name="arrow-forward"
                  size={15}
                  color={hasUpdate ? COLORS.accent : COLORS.labelTertiary}
                />
              </View>

              <View style={styles.verCol}>
                <Text style={styles.verLabel}>MỚI NHẤT</Text>
                <Text
                  style={[
                    styles.verLatest,
                    hasUpdate && { color: COLORS.accent },
                    isUpToDate && { color: COLORS.success },
                  ]}
                >
                  {checking && !release ? '...' : release?.latestVersion || '—'}
                </Text>
              </View>
            </View>

            {/* Compact APK Metadata Chip */}
            {release?.apkName ? (
              <View style={styles.apkChip}>
                <Ionicons name="logo-android" size={14} color={COLORS.success} />
                <Text style={styles.apkName} numberOfLines={1}>
                  {release.apkName}
                </Text>
                {release.apkSize > 0 ? (
                  <View style={styles.apkSizeBadge}>
                    <Text style={styles.apkSizeText}>{formatBytes(release.apkSize)}</Text>
                  </View>
                ) : null}
              </View>
            ) : null}

            {/* Structured Changelog Section */}
            <View style={styles.notesHeader}>
              <Text style={styles.notesSectionLabel}>
                {hasUpdate
                  ? 'THAY ĐỔI Ở BẢN MỚI'
                  : release?.latestVersion
                    ? `CÓ GÌ MỚI Ở ${release.latestVersion.toUpperCase()}`
                    : 'NHẬT KÝ THAY ĐỔI'}
              </Text>
              {release?.htmlUrl ? (
                <Pressable
                  onPress={handleOpenGitHub}
                  hitSlop={8}
                  style={({ pressed }) => [styles.githubLinkPill, pressed && { opacity: 0.72 }]}
                >
                  <Text style={styles.githubLinkText}>GitHub</Text>
                  <Ionicons name="open-outline" size={12} color={COLORS.accent} />
                </Pressable>
              ) : null}
            </View>

            <View style={styles.notesCard}>
              {checking && !release ? (
                <View style={styles.notesLoading}>
                  <ActivityIndicator size="small" color={COLORS.accent} />
                  <Text style={styles.notesLoadingText}>Đang tải thông tin bản mới...</Text>
                </View>
              ) : (
                <ScrollView
                  style={styles.notesScroll}
                  contentContainerStyle={styles.notesScrollContent}
                  nestedScrollEnabled
                  showsVerticalScrollIndicator={false}
                >
                  {totalItems > 0 ? (
                    versionGroups.map((group, gIdx) => {
                      const groupDate = formatReleaseDate(group.publishedAt);
                      return (
                        <View
                          key={group.version}
                          style={gIdx > 0 ? styles.groupDividerTop : undefined}
                        >
                          {versionGroups.length > 1 ? (
                            <View style={styles.groupPillRow}>
                              <View style={styles.groupVersionPill}>
                                <Text style={styles.groupVersionText}>{group.version}</Text>
                              </View>
                              {groupDate ? (
                                <Text style={styles.groupDateText}>{groupDate}</Text>
                              ) : null}
                            </View>
                          ) : null}

                          <View style={styles.itemsList}>
                            {group.items.map((item, iIdx) => {
                              const meta = CHANGE_ICON_META[item.kind] || CHANGE_ICON_META.general;
                              return (
                                <View key={`${group.version}_${iIdx}`} style={styles.changeRow}>
                                  <View style={[styles.changeIconWrap, { backgroundColor: meta.bg }]}>
                                    <Ionicons
                                      name={meta.icon}
                                      size={item.kind === 'general' ? 8 : 13}
                                      color={meta.color}
                                    />
                                  </View>
                                  <View style={styles.changeTextCol}>
                                    {item.title ? (
                                      <Text style={styles.changeTitle}>{item.title}</Text>
                                    ) : null}
                                    {item.text ? (
                                      <Text style={styles.changeText}>{item.text}</Text>
                                    ) : null}
                                    {item.subItems && item.subItems.length > 0 ? (
                                      <View style={styles.subItemsWrap}>
                                        {item.subItems.map((sub, sIdx) => (
                                          <Text key={sIdx} style={styles.subItemText}>
                                            {`• ${sub}`}
                                          </Text>
                                        ))}
                                      </View>
                                    ) : null}
                                  </View>
                                </View>
                              );
                            })}
                          </View>
                        </View>
                      );
                    })
                  ) : (
                    <Text style={styles.emptyNotesText}>
                      Bản cập nhật này gồm các cải tiến hiệu năng và sửa lỗi nhỏ.
                    </Text>
                  )}
                </ScrollView>
              )}
            </View>

            {/* Download Progress Card */}
            {downloading && progress ? (
              <View style={styles.progressCard}>
                <View style={styles.progressTopRow}>
                  <Text style={styles.progressLabel}>Đang tải bản cài đặt...</Text>
                  <Text style={styles.progressPct}>{`${pct}%`}</Text>
                </View>
                <View style={styles.progressBarBg}>
                  <LinearGradient
                    colors={['#0A84FF', '#5AC8FA']}
                    start={{ x: 0, y: 0.5 }}
                    end={{ x: 1, y: 0.5 }}
                    style={[styles.progressBarFill, { width: `${Math.max(2, pct)}%` }]}
                  />
                </View>
                <Text style={styles.progressBytes}>
                  {`${formatBytes(progress.bytesWritten)} / ${formatBytes(progress.totalBytes)}`}
                </Text>
              </View>
            ) : null}

            {/* Semantic Status / Error Pill Banner */}
            {statusText ? (
              <View
                style={[
                  styles.bannerPill,
                  isUpToDate ? styles.bannerPillOk : styles.bannerPillInfo,
                ]}
              >
                <Ionicons
                  name={isUpToDate ? 'checkmark-circle' : 'information-circle'}
                  size={16}
                  color={isUpToDate ? COLORS.success : COLORS.accent}
                />
                <Text style={styles.bannerPillText}>{statusText}</Text>
              </View>
            ) : null}

            {errorText ? (
              <View style={[styles.bannerPill, styles.bannerPillErr]}>
                <Ionicons name="alert-circle" size={16} color={COLORS.dangerText} />
                <Text style={[styles.bannerPillText, { color: '#FFB4AE' }]}>{errorText}</Text>
              </View>
            ) : null}

            {/* Action Row */}
            <View style={styles.actions}>
              <Pressable
                onPress={handleCheck}
                disabled={checking || downloading}
                style={({ pressed }) => [
                  styles.btnSecondary,
                  (checking || downloading) && { opacity: 0.55 },
                  pressed && { opacity: 0.78 },
                ]}
              >
                {checking ? (
                  <ActivityIndicator size="small" color={COLORS.label} />
                ) : (
                  <Ionicons name="refresh-outline" size={17} color={COLORS.label} />
                )}
                <Text style={styles.btnSecondaryText}>Kiểm tra</Text>
              </Pressable>

              <Pressable
                onPress={handleInstall}
                disabled={!release || downloading || checking}
                style={({ pressed }) => [
                  styles.btnPrimary,
                  (!release || downloading || checking) && styles.btnPrimaryDisabled,
                  pressed && { opacity: 0.86 },
                ]}
              >
                {downloading ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Ionicons name="download-outline" size={18} color="#FFFFFF" />
                )}
                <Text style={styles.btnPrimaryText} numberOfLines={1}>
                  {primaryCta}
                </Text>
              </Pressable>
            </View>
          </GlassSurface>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 4, 10, 0.62)',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  dismissArea: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  sheetOuter: {
    width: '100%',
    maxWidth: 520,
  },
  sheet: {
    width: '100%',
    borderTopLeftRadius: RADIUS.sheet,
    borderTopRightRadius: RADIUS.sheet,
    borderTopWidth: 1,
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderRightWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.hairlineStrong,
    borderTopColor: COLORS.specularTop,
    paddingHorizontal: 18,
    overflow: 'hidden',
    ...SQUIRCLE,
  },
  topGlow: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 150,
  },
  grabberWrap: {
    alignItems: 'center',
    paddingTop: 10,
    paddingBottom: 8,
  },
  grabber: {
    width: 40,
    height: 5,
    borderRadius: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.28)',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 16,
  },
  heroEmblem: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    ...SQUIRCLE,
  },
  heroEmblemOk: {
    backgroundColor: COLORS.successSoft,
    borderWidth: 1,
    borderColor: 'rgba(50, 215, 75, 0.35)',
  },
  headerTextWrap: {
    flex: 1,
  },
  title: {
    ...TYPE.headline,
    fontSize: 18,
    color: COLORS.label,
    fontWeight: '700',
  },
  subtitle: {
    ...TYPE.caption,
    color: COLORS.labelSecondary,
    marginTop: 2,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.glassPill,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  versionCapsule: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: RADIUS.card,
    borderWidth: 1,
    borderColor: COLORS.hairline,
    paddingVertical: 12,
    paddingHorizontal: 16,
    marginBottom: 10,
    ...SQUIRCLE,
  },
  verCol: {
    flex: 1,
    alignItems: 'center',
  },
  verLabel: {
    ...TYPE.micro,
    color: COLORS.labelTertiary,
    letterSpacing: 0.6,
    marginBottom: 3,
  },
  verCurrent: {
    ...TYPE.headline,
    ...TYPE.mono,
    fontSize: 19,
    color: COLORS.labelSecondary,
    fontWeight: '700',
  },
  verLatest: {
    ...TYPE.headline,
    ...TYPE.mono,
    fontSize: 19,
    color: COLORS.label,
    fontWeight: '700',
  },
  verArrowBadge: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: COLORS.glassPill,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.hairline,
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 8,
  },
  verArrowBadgeActive: {
    backgroundColor: COLORS.accentSoft,
    borderColor: COLORS.accentBorder,
  },
  apkChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderRadius: RADIUS.pill,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.hairline,
    paddingVertical: 7,
    paddingHorizontal: 12,
    marginBottom: 14,
  },
  apkName: {
    ...TYPE.caption,
    ...TYPE.mono,
    color: COLORS.labelSecondary,
    flex: 1,
  },
  apkSizeBadge: {
    backgroundColor: COLORS.glassPill,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  apkSizeText: {
    ...TYPE.micro,
    ...TYPE.mono,
    color: COLORS.label,
  },
  notesHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
    paddingHorizontal: 2,
  },
  notesSectionLabel: {
    ...TYPE.micro,
    color: COLORS.labelTertiary,
    letterSpacing: 0.6,
    fontWeight: '700',
  },
  githubLinkPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.accentSoft,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.accentBorder,
  },
  githubLinkText: {
    ...TYPE.micro,
    color: COLORS.accent,
    fontWeight: '700',
  },
  notesCard: {
    backgroundColor: 'rgba(10, 14, 24, 0.58)',
    borderRadius: RADIUS.card,
    borderWidth: 1,
    borderColor: COLORS.hairline,
    marginBottom: 14,
    overflow: 'hidden',
    ...SQUIRCLE,
  },
  notesLoading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 28,
    paddingHorizontal: 16,
  },
  notesLoadingText: {
    ...TYPE.footnote,
    color: COLORS.labelSecondary,
  },
  notesScroll: {
    maxHeight: 280,
  },
  notesScrollContent: {
    padding: 14,
  },
  groupDividerTop: {
    marginTop: 14,
    paddingTop: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.hairline,
  },
  groupPillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  groupVersionPill: {
    backgroundColor: COLORS.accentSoft,
    borderRadius: RADIUS.pill,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.accentBorder,
    paddingHorizontal: 9,
    paddingVertical: 2,
  },
  groupVersionText: {
    ...TYPE.micro,
    ...TYPE.mono,
    color: COLORS.accent,
    fontWeight: '700',
  },
  groupDateText: {
    ...TYPE.caption,
    color: COLORS.labelTertiary,
  },
  itemsList: {
    gap: 11,
  },
  changeRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  changeIconWrap: {
    width: 24,
    height: 24,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
    ...SQUIRCLE,
  },
  changeTextCol: {
    flex: 1,
  },
  changeTitle: {
    ...TYPE.subheadline,
    fontSize: 14,
    color: COLORS.label,
    fontWeight: '700',
    lineHeight: 19,
    marginBottom: 1,
  },
  changeText: {
    ...TYPE.footnote,
    color: COLORS.labelSecondary,
    lineHeight: 19,
  },
  subItemsWrap: {
    marginTop: 4,
    gap: 3,
    paddingLeft: 2,
  },
  subItemText: {
    ...TYPE.caption,
    color: COLORS.labelTertiary,
    lineHeight: 17,
  },
  emptyNotesText: {
    ...TYPE.footnote,
    color: COLORS.labelSecondary,
    textAlign: 'center',
    paddingVertical: 14,
    lineHeight: 20,
  },
  progressCard: {
    backgroundColor: 'rgba(10, 132, 255, 0.10)',
    borderRadius: RADIUS.control,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    padding: 12,
    marginBottom: 12,
    ...SQUIRCLE,
  },
  progressTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  progressLabel: {
    ...TYPE.caption,
    color: COLORS.label,
    fontWeight: '600',
  },
  progressPct: {
    ...TYPE.caption,
    ...TYPE.mono,
    color: COLORS.accent,
    fontWeight: '700',
  },
  progressBarBg: {
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    overflow: 'hidden',
    marginBottom: 6,
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 3,
  },
  progressBytes: {
    ...TYPE.micro,
    ...TYPE.mono,
    color: COLORS.labelSecondary,
    textAlign: 'right',
  },
  bannerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: RADIUS.control,
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: 12,
    ...SQUIRCLE,
  },
  bannerPillInfo: {
    backgroundColor: COLORS.accentSoft,
    borderColor: COLORS.accentBorder,
  },
  bannerPillOk: {
    backgroundColor: COLORS.successSoft,
    borderColor: 'rgba(50, 215, 75, 0.35)',
  },
  bannerPillErr: {
    backgroundColor: COLORS.recordRedSoft,
    borderColor: 'rgba(255, 69, 58, 0.38)',
  },
  bannerPillText: {
    ...TYPE.footnote,
    color: COLORS.label,
    flex: 1,
    lineHeight: 18,
  },
  actions: {
    flexDirection: 'row',
    gap: TOUCH.gap,
  },
  btnSecondary: {
    minHeight: TOUCH.minSize + 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 16,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.glassPill,
    borderWidth: 1,
    borderColor: COLORS.hairline,
  },
  btnSecondaryText: {
    ...TYPE.subheadline,
    color: COLORS.label,
    fontWeight: '600',
  },
  btnPrimary: {
    flex: 1,
    minHeight: TOUCH.minSize + 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 16,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.accentFill,
    shadowColor: '#0A84FF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 5,
  },
  btnPrimaryDisabled: {
    opacity: 0.52,
    shadowOpacity: 0,
    elevation: 0,
  },
  btnPrimaryText: {
    ...TYPE.subheadline,
    color: '#FFFFFF',
    fontWeight: '700',
  },
});
