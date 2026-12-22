import React from 'react';
import {
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADIUS, SQUIRCLE, TOUCH, TYPE } from '../constants/theme';
import {
  EXPORT_QUALITY_OPTIONS,
  getExportQualitySummary,
} from '../constants/exportQuality';
import {
  ASPECT_RATIO_OPTIONS,
  FIT_MODE_OPTIONS,
  formatSpeed,
  getVideoFilterPreset,
  hasActiveColorEdits,
  hasActiveVideoEdits,
} from '../constants/videoEdit';
import {
  ExportQuality,
  OutputFormat,
  ProcessingProgress,
  RenderResponse,
  SelectedMedia,
  VideoAspectRatio,
  VideoEditParams,
  VideoFitMode,
  VisualizerStyle,
} from '../types/studio';
import { formatBytes } from '../utils/format';
import { GlassSurface } from './GlassSurface';
import { ProcessingProgressCard } from './ProcessingProgressCard';
import { ResultPlayerCard } from './ResultPlayerCard';

interface ExportSheetProps {
  visible: boolean;
  media: SelectedMedia | null;
  durationSec: number;
  trimStartSec: number;
  trimEndSec: number;
  outputFormat: OutputFormat;
  exportQuality: ExportQuality;
  videoParams: VideoEditParams;
  visualizerStyle: VisualizerStyle;
  visualizerBgImage: SelectedMedia | null;
  rendering: boolean;
  renderProgress: ProcessingProgress | null;
  renderResult: RenderResponse | null;
  errorMsg: string | null;
  onSelectFormat: (fmt: OutputFormat) => void;
  onSelectQuality: (q: ExportQuality) => void;
  onChangeAspectRatio: (r: VideoAspectRatio) => void;
  onChangeFitMode: (m: VideoFitMode) => void;
  onSelectVisualizerStyle: (style: VisualizerStyle) => void;
  onPickVisualizerBg: () => void;
  onClearVisualizerBg: () => void;
  onCancelRender: (() => void) | null;
  onRender: () => void;
  onClose: () => void;
}

export function ExportSheet({
  visible,
  media,
  durationSec,
  trimStartSec,
  trimEndSec,
  outputFormat,
  exportQuality,
  videoParams,
  visualizerStyle,
  visualizerBgImage,
  rendering,
  renderProgress,
  renderResult,
  errorMsg,
  onSelectFormat,
  onSelectQuality,
  onChangeAspectRatio,
  onChangeFitMode,
  onSelectVisualizerStyle,
  onPickVisualizerBg,
  onClearVisualizerBg,
  onCancelRender,
  onRender,
  onClose,
}: ExportSheetProps) {
  const canVideo = Boolean(media?.isVideo);
  const formats: {
    id: OutputFormat;
    label: string;
    icon:
      | 'videocam-outline'
      | 'musical-note-outline'
      | 'disc-outline'
      | 'pulse-outline';
  }[] = [
    ...(canVideo ? [{ id: 'mp4' as const, label: 'MP4 Video', icon: 'videocam-outline' as const }] : []),
    { id: 'visualizer', label: 'Video Sóng Âm', icon: 'pulse-outline' },
    { id: 'mp3', label: 'MP3', icon: 'musical-note-outline' },
    { id: 'wav', label: 'WAV', icon: 'disc-outline' },
  ];

  const isViz = outputFormat === 'visualizer';
  const isMp4 = outputFormat === 'mp4';
  const showRatioPicker = isMp4 || isViz;
  const effVizRatio: VideoAspectRatio =
    videoParams.aspectRatio === 'original' ? '9:16' : videoParams.aspectRatio;
  const ratioOptions = isViz
    ? ASPECT_RATIO_OPTIONS.filter((o) => o.id !== 'original')
    : ASPECT_RATIO_OPTIONS;

  const effectiveDuration =
    trimEndSec > trimStartSec
      ? trimEndSec - trimStartSec
      : Math.max(0, durationSec - trimStartSec);
  const hasTrim =
    trimStartSec > 0 || (trimEndSec > 0 && trimEndSec < (durationSec || Infinity));
  const willStreamCopy =
    isMp4 &&
    exportQuality === 'master' &&
    !hasTrim &&
    !hasActiveVideoEdits(videoParams);
  const qualitySummary = getExportQualitySummary(
    outputFormat,
    exportQuality,
    effectiveDuration,
    {
      aspectRatio: isViz ? effVizRatio : videoParams.aspectRatio,
      speed: videoParams.speed,
      willStreamCopy,
      sourceSizeBytes: media?.size,
    }
  );

  // Build concise summary pill for active speed / color / text edits
  const editParts: string[] = [];
  if (isMp4 && Math.abs(videoParams.speed - 1) >= 0.01) {
    editParts.push(`Tốc độ ${formatSpeed(videoParams.speed)}`);
  }
  if (isMp4 && hasActiveColorEdits(videoParams)) {
    if (videoParams.filterPreset !== 'none') {
      editParts.push(`Lọc ${getVideoFilterPreset(videoParams.filterPreset).label}`);
    } else {
      editParts.push('Đã chỉnh màu');
    }
  }
  const activeTextCount = (videoParams.textLayers || []).filter(
    (l) => l.text.trim().length > 0
  ).length;
  if ((isMp4 || isViz) && activeTextCount > 0) {
    editParts.push(`${activeTextCount} lớp chữ`);
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={styles.dismissArea} onPress={onClose} />

        <GlassSurface strong intensity={85} variant="sheet" style={styles.sheet}>
          <View style={styles.grabberWrap}>
            <View style={styles.grabber} />
          </View>

          <View style={styles.header}>
            <Text style={styles.title}>Xuất bản Studio</Text>
            <Pressable
              onPress={onClose}
              accessibilityLabel="Đóng hộp thoại xuất file"
              style={({ pressed }) => [styles.closeBtn, pressed && { opacity: 0.7 }]}
            >
              <Ionicons name="close" size={20} color={COLORS.labelSecondary} />
            </Pressable>
          </View>

          <ScrollView style={styles.scroll} contentContainerStyle={{ paddingBottom: 16 }}>
            {!media ? (
              <Text style={styles.emptyHint}>
                Hãy chọn video hoặc file ghi âm giọng hát ở màn hình Studio trước khi xuất.
              </Text>
            ) : (
              <>
                <Text style={styles.sectionLabel}>Định dạng</Text>
                <View style={styles.formatGrid}>
                  {formats.map((f) => {
                    const active = outputFormat === f.id;
                    return (
                      <Pressable
                        key={f.id}
                        disabled={rendering}
                        onPress={() => onSelectFormat(f.id)}
                        style={({ pressed }) => [
                          styles.formatBtn,
                          active && styles.formatBtnActive,
                          rendering && { opacity: 0.6 },
                          pressed && { opacity: 0.8 },
                        ]}
                      >
                        <Ionicons
                          name={f.icon}
                          size={18}
                          color={active ? COLORS.accent : COLORS.labelSecondary}
                        />
                        <Text
                          style={[
                            styles.formatText,
                            active && styles.formatTextActive,
                          ]}
                          numberOfLines={1}
                        >
                          {f.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                {showRatioPicker ? (
                  <>
                    <Text style={styles.sectionLabel}>Tỉ lệ khung hình</Text>
                    <View style={styles.ratioRow}>
                      {ratioOptions.map((opt) => {
                        const active = isViz
                          ? effVizRatio === opt.id
                          : videoParams.aspectRatio === opt.id;
                        return (
                          <Pressable
                            key={opt.id}
                            disabled={rendering}
                            onPress={() => onChangeAspectRatio(opt.id)}
                            style={[
                              styles.ratioPill,
                              active && styles.ratioPillActive,
                              rendering && { opacity: 0.6 },
                            ]}
                          >
                            <Text
                              style={[
                                styles.ratioPillText,
                                active && styles.ratioPillTextActive,
                              ]}
                            >
                              {opt.label}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>

                    {isMp4 && videoParams.aspectRatio !== 'original' ? (
                      <>
                        <Text style={styles.sectionLabel}>Kiểu khung hình</Text>
                        <View style={styles.qualitySegment}>
                          {FIT_MODE_OPTIONS.map((opt) => {
                            const active = videoParams.fitMode === opt.id;
                            return (
                              <Pressable
                                key={opt.id}
                                disabled={rendering}
                                onPress={() => onChangeFitMode(opt.id)}
                                style={[
                                  styles.qualityBtn,
                                  active && styles.qualityBtnActive,
                                  rendering && { opacity: 0.6 },
                                ]}
                              >
                                <Text
                                  style={[
                                    styles.qualityText,
                                    active && styles.qualityTextActive,
                                  ]}
                                >
                                  {opt.label}
                                </Text>
                              </Pressable>
                            );
                          })}
                        </View>
                      </>
                    ) : null}
                  </>
                ) : null}

                <Text style={styles.sectionLabel}>Chất lượng xuất</Text>
                <View style={styles.qualitySegment}>
                  {EXPORT_QUALITY_OPTIONS.map((opt) => {
                    const active = exportQuality === opt.id;
                    return (
                      <Pressable
                        key={opt.id}
                        disabled={rendering}
                        onPress={() => onSelectQuality(opt.id)}
                        style={[
                          styles.qualityBtn,
                          active && styles.qualityBtnActive,
                          rendering && { opacity: 0.6 },
                        ]}
                      >
                        <Text
                          style={[
                            styles.qualityText,
                            active && styles.qualityTextActive,
                          ]}
                        >
                          {opt.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <View style={styles.specPill}>
                  <Ionicons name="speedometer-outline" size={15} color={COLORS.accent} />
                  <Text style={styles.specMono} numberOfLines={1}>
                    {qualitySummary.specText}
                  </Text>
                  {qualitySummary.estimatedBytes ? (
                    <Text style={styles.estMono}>
                      {`~${formatBytes(qualitySummary.estimatedBytes)}`}
                    </Text>
                  ) : null}
                </View>

                {editParts.length > 0 ? (
                  <View style={styles.editSummaryPill}>
                    <Ionicons name="sparkles-outline" size={14} color={COLORS.accent} />
                    <Text style={styles.editSummaryText} numberOfLines={1}>
                      {editParts.join(' · ')}
                    </Text>
                  </View>
                ) : null}

                {isViz ? (
                  <View style={styles.vizCard}>
                    <Text style={styles.vizTitle}>
                      {`Tùy chọn Video Sóng Âm ${effVizRatio}`}
                    </Text>

                    <View style={styles.styleRow}>
                      {(
                        [
                          { id: 'wave', label: 'Sóng đối xứng', icon: 'pulse-outline' },
                          { id: 'bars', label: 'Cột tần số', icon: 'stats-chart-outline' },
                        ] as const
                      ).map((opt) => {
                        const active = visualizerStyle === opt.id;
                        return (
                          <Pressable
                            key={opt.id}
                            disabled={rendering}
                            onPress={() => onSelectVisualizerStyle(opt.id)}
                            style={[styles.styleBtn, active && styles.styleBtnActive]}
                          >
                            <Ionicons
                              name={opt.icon}
                              size={16}
                              color={active ? COLORS.accent : COLORS.labelSecondary}
                            />
                            <Text style={[styles.styleText, active && styles.styleTextActive]}>
                              {opt.label}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>

                    <View style={styles.bgRow}>
                      {visualizerBgImage ? (
                        <Image
                          source={{ uri: visualizerBgImage.uri }}
                          style={styles.bgThumb}
                          resizeMode="cover"
                        />
                      ) : (
                        <View style={styles.bgPlaceholder}>
                          <Ionicons name="color-palette-outline" size={19} color={COLORS.accent} />
                        </View>
                      )}

                      <View style={{ flex: 1 }}>
                        <Text style={styles.bgName} numberOfLines={1}>
                          {visualizerBgImage ? visualizerBgImage.name : 'Nền tối Studio'}
                        </Text>
                        <Text style={styles.bgHint}>
                          {visualizerBgImage ? 'Đã phủ lớp tối mờ' : 'Chọn ảnh bìa (tùy chọn)'}
                        </Text>
                      </View>

                      {visualizerBgImage ? (
                        <Pressable
                          onPress={onClearVisualizerBg}
                          disabled={rendering}
                          accessibilityLabel="Bỏ ảnh nền"
                          style={styles.bgIconBtn}
                        >
                          <Ionicons name="close-circle-outline" size={20} color={COLORS.labelSecondary} />
                        </Pressable>
                      ) : null}

                      <Pressable
                        onPress={onPickVisualizerBg}
                        disabled={rendering}
                        style={({ pressed }) => [styles.bgPickBtn, pressed && { opacity: 0.78 }]}
                      >
                        <Ionicons name="image-outline" size={16} color={COLORS.label} />
                        <Text style={styles.bgPickText}>Ảnh</Text>
                      </Pressable>
                    </View>
                  </View>
                ) : null}

                {errorMsg ? (
                  <View style={styles.errorBox}>
                    <Ionicons name="alert-circle-outline" size={18} color={COLORS.dangerText} />
                    <Text style={styles.errorText}>{errorMsg}</Text>
                  </View>
                ) : null}

                {rendering ? (
                  <ProcessingProgressCard
                    progress={renderProgress}
                    fallbackLabel={
                      isViz
                        ? `Đang dựng Video Sóng Âm ${effVizRatio}...`
                        : `Đang xuất ${outputFormat.toUpperCase()}...`
                    }
                    onCancel={onCancelRender}
                  />
                ) : (
                  <Pressable
                    onPress={onRender}
                    style={({ pressed }) => [
                      styles.renderBtn,
                      pressed && { opacity: 0.85 },
                    ]}
                  >
                    <Ionicons
                      name={isViz ? 'pulse-outline' : 'share-outline'}
                      size={20}
                      color="#FFFFFF"
                    />
                    <Text style={styles.renderBtnText}>
                      {isViz
                        ? `Tạo Video Sóng Âm ${effVizRatio}`
                        : `Xuất ${outputFormat.toUpperCase()} ngay`}
                    </Text>
                  </Pressable>
                )}

                {renderResult ? <ResultPlayerCard result={renderResult} /> : null}
              </>
            )}
          </ScrollView>
        </GlassSurface>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 4, 10, 0.56)',
    justifyContent: 'flex-end',
  },
  dismissArea: {
    flex: 1,
  },
  sheet: {
    maxHeight: '90%',
    borderTopLeftRadius: RADIUS.sheet,
    borderTopRightRadius: RADIUS.sheet,
    borderTopWidth: 1,
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderRightWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.hairlineStrong,
    borderTopColor: COLORS.specularTop,
    paddingHorizontal: 18,
    paddingBottom: 24,
  },
  grabberWrap: {
    alignItems: 'center',
    paddingTop: 10,
    paddingBottom: 6,
  },
  grabber: {
    width: 40,
    height: 5,
    borderRadius: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.30)',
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
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.glassPill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    flexGrow: 0,
  },
  emptyHint: {
    ...TYPE.subheadline,
    color: COLORS.labelSecondary,
    textAlign: 'center',
    paddingVertical: 32,
  },
  sectionLabel: {
    ...TYPE.footnote,
    color: COLORS.labelSecondary,
    fontWeight: '600',
    marginBottom: 8,
    marginLeft: 2,
  },
  formatGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 14,
  },
  formatBtn: {
    flexGrow: 1,
    flexBasis: '46%',
    minHeight: TOUCH.minSize,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 12,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.glassPill,
    borderWidth: 1,
    borderColor: COLORS.hairline,
  },
  formatBtnActive: {
    backgroundColor: COLORS.accentSoft,
    borderColor: COLORS.accentBorder,
  },
  formatText: {
    ...TYPE.subheadline,
    color: COLORS.labelSecondary,
    fontWeight: '600',
  },
  formatTextActive: {
    color: COLORS.label,
  },
  ratioRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 12,
  },
  ratioPill: {
    flexGrow: 1,
    flexBasis: '14%',
    minHeight: 38,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.glassPill,
    borderWidth: 1,
    borderColor: COLORS.hairline,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  ratioPillActive: {
    backgroundColor: COLORS.accentSoft,
    borderColor: COLORS.accentBorder,
  },
  ratioPillText: {
    ...TYPE.caption,
    ...TYPE.mono,
    color: COLORS.labelSecondary,
    fontWeight: '600',
  },
  ratioPillTextActive: {
    color: COLORS.label,
    fontWeight: '700',
  },
  qualitySegment: {
    flexDirection: 'row',
    backgroundColor: COLORS.glassPill,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.hairline,
    padding: 4,
    gap: 4,
    marginBottom: 10,
  },
  qualityBtn: {
    flex: 1,
    minHeight: 38,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qualityBtnActive: {
    backgroundColor: COLORS.glassPillActive,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.24)',
  },
  qualityText: {
    ...TYPE.footnote,
    color: COLORS.labelSecondary,
    fontWeight: '600',
  },
  qualityTextActive: {
    color: COLORS.label,
    fontWeight: '700',
  },
  specPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: RADIUS.control,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.hairline,
    marginBottom: 10,
    ...SQUIRCLE,
  },
  specMono: {
    ...TYPE.caption,
    ...TYPE.mono,
    color: COLORS.labelSecondary,
    flex: 1,
  },
  estMono: {
    ...TYPE.caption,
    ...TYPE.mono,
    color: COLORS.accent,
    fontWeight: '700',
  },
  editSummaryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADIUS.control,
    backgroundColor: COLORS.accentSoft,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.accentBorder,
    marginBottom: 14,
    ...SQUIRCLE,
  },
  editSummaryText: {
    ...TYPE.caption,
    color: COLORS.label,
    fontWeight: '600',
    flex: 1,
  },
  vizCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: RADIUS.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.hairline,
    padding: 14,
    marginBottom: 16,
    ...SQUIRCLE,
  },
  vizTitle: {
    ...TYPE.footnote,
    color: COLORS.label,
    fontWeight: '600',
    marginBottom: 10,
  },
  styleRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 12,
  },
  styleBtn: {
    flex: 1,
    minHeight: TOUCH.minSize,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.glassPill,
    borderWidth: 1,
    borderColor: COLORS.hairline,
  },
  styleBtnActive: {
    backgroundColor: COLORS.accentSoft,
    borderColor: COLORS.accentBorder,
  },
  styleText: {
    ...TYPE.footnote,
    color: COLORS.labelSecondary,
    fontWeight: '600',
  },
  styleTextActive: {
    color: COLORS.label,
  },
  bgRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(0, 0, 0, 0.22)',
    borderRadius: RADIUS.control,
    padding: 8,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.hairline,
    ...SQUIRCLE,
  },
  bgThumb: {
    width: 44,
    height: 44,
    borderRadius: 10,
  },
  bgPlaceholder: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: COLORS.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bgName: {
    ...TYPE.footnote,
    color: COLORS.label,
    fontWeight: '600',
  },
  bgHint: {
    ...TYPE.caption,
    color: COLORS.labelTertiary,
  },
  bgIconBtn: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bgPickBtn: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 14,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.glassPillActive,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.hairlineStrong,
  },
  bgPickText: {
    ...TYPE.footnote,
    color: COLORS.label,
    fontWeight: '600',
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: RADIUS.control,
    backgroundColor: COLORS.recordRedSoft,
    marginBottom: 14,
    ...SQUIRCLE,
  },
  errorText: {
    ...TYPE.footnote,
    color: '#FFB4AE',
    flex: 1,
  },
  renderBtn: {
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.accentFill,
    shadowColor: '#0A84FF',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 14,
    elevation: 6,
  },
  renderBtnText: {
    ...TYPE.headline,
    color: '#FFFFFF',
  },
});
