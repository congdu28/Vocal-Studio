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
  OutputFormat,
  ProcessingProgress,
  RenderResponse,
  SelectedMedia,
  VisualizerStyle,
} from '../types/studio';
import { GlassSurface } from './GlassSurface';
import { ProcessingProgressCard } from './ProcessingProgressCard';
import { ResultPlayerCard } from './ResultPlayerCard';

interface ExportSheetProps {
  visible: boolean;
  media: SelectedMedia | null;
  outputFormat: OutputFormat;
  visualizerStyle: VisualizerStyle;
  visualizerBgImage: SelectedMedia | null;
  rendering: boolean;
  renderProgress: ProcessingProgress | null;
  renderResult: RenderResponse | null;
  errorMsg: string | null;
  onSelectFormat: (fmt: OutputFormat) => void;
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
  outputFormat,
  visualizerStyle,
  visualizerBgImage,
  rendering,
  renderProgress,
  renderResult,
  errorMsg,
  onSelectFormat,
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
    { id: 'mp3', label: 'MP3 320k', icon: 'musical-note-outline' },
    { id: 'wav', label: 'WAV Studio', icon: 'disc-outline' },
  ];

  const isViz = outputFormat === 'visualizer';

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={styles.dismissArea} onPress={onClose} />

        <GlassSurface strong intensity={85} style={styles.sheet}>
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
              <Ionicons name="close" size={22} color={COLORS.labelSecondary} />
            </Pressable>
          </View>

          <ScrollView style={styles.scroll} contentContainerStyle={{ paddingBottom: 16 }}>
            {!media ? (
              <Text style={styles.emptyHint}>
                Hãy chọn video hoặc file ghi âm giọng hát ở màn hình Studio trước khi xuất.
              </Text>
            ) : (
              <>
                <Text style={styles.sectionLabel}>Định dạng xuất</Text>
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

                {isViz ? (
                  <View style={styles.vizCard}>
                    <Text style={styles.vizTitle}>Video Sóng Âm 9:16 (TikTok / Reels / Shorts)</Text>
                    <Text style={styles.vizSub}>
                      Tự động tạo video dọc 720×1280 với hiệu ứng sóng nhạc chạy theo giọng hát Studio.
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
                          <Ionicons name="color-palette-outline" size={20} color={COLORS.accent} />
                        </View>
                      )}

                      <View style={{ flex: 1 }}>
                        <Text style={styles.bgName} numberOfLines={1}>
                          {visualizerBgImage ? visualizerBgImage.name : 'Nền tối Studio mặc định'}
                        </Text>
                        <Text style={styles.bgHint}>
                          {visualizerBgImage
                            ? 'Tự phủ lớp tối mờ để sóng nhạc nổi bật'
                            : 'Chọn ảnh bìa từ thư viện (tùy chọn)'}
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
                        <Ionicons name="image-outline" size={17} color={COLORS.label} />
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
                        ? 'Đang dựng Video Sóng Âm 9:16...'
                        : `Đang xuất ${outputFormat.toUpperCase()} chuẩn Studio...`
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
                        ? 'Tạo Video Sóng Âm 9:16'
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
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    justifyContent: 'flex-end',
  },
  dismissArea: {
    flex: 1,
  },
  sheet: {
    maxHeight: '88%',
    borderTopLeftRadius: RADIUS.sheet,
    borderTopRightRadius: RADIUS.sheet,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.hairlineStrong,
    paddingHorizontal: 16,
    paddingBottom: 24,
    ...SQUIRCLE,
  },
  grabberWrap: {
    alignItems: 'center',
    paddingTop: 10,
    paddingBottom: 6,
  },
  grabber: {
    width: 38,
    height: 5,
    borderRadius: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.28)',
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
  scroll: {
    flexGrow: 0,
  },
  emptyHint: {
    ...TYPE.body,
    color: COLORS.labelSecondary,
    textAlign: 'center',
    paddingVertical: 28,
  },
  sectionLabel: {
    ...TYPE.subheadline,
    color: COLORS.labelSecondary,
    marginBottom: 10,
  },
  formatGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: TOUCH.gap,
    marginBottom: 16,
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
    borderRadius: RADIUS.control,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.hairline,
    ...SQUIRCLE,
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
  vizCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.hairline,
    padding: 14,
    marginBottom: 16,
    ...SQUIRCLE,
  },
  vizTitle: {
    ...TYPE.subheadline,
    color: COLORS.label,
    fontWeight: '600',
    marginBottom: 4,
  },
  vizSub: {
    ...TYPE.caption,
    color: COLORS.labelSecondary,
    lineHeight: 17,
    marginBottom: 12,
  },
  styleRow: {
    flexDirection: 'row',
    gap: TOUCH.gap,
    marginBottom: 12,
  },
  styleBtn: {
    flex: 1,
    minHeight: TOUCH.minSize,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: RADIUS.control,
    backgroundColor: COLORS.stage,
    borderWidth: 1,
    borderColor: COLORS.hairline,
    ...SQUIRCLE,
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
    backgroundColor: COLORS.stage,
    borderRadius: RADIUS.control,
    padding: 8,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.hairline,
    ...SQUIRCLE,
  },
  bgThumb: {
    width: 44,
    height: 44,
    borderRadius: 6,
  },
  bgPlaceholder: {
    width: 44,
    height: 44,
    borderRadius: 6,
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
    width: TOUCH.minSize,
    height: TOUCH.minSize,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bgPickBtn: {
    minHeight: TOUCH.minSize,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 12,
    borderRadius: RADIUS.control,
    backgroundColor: COLORS.surfaceElevated,
    ...SQUIRCLE,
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
    minHeight: TOUCH.minSize + 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: RADIUS.control,
    backgroundColor: COLORS.accentFill,
    ...SQUIRCLE,
  },
  renderBtnText: {
    ...TYPE.headline,
    color: '#FFFFFF',
  },
});
