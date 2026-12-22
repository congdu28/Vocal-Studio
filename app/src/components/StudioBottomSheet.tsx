import React from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADIUS, SQUIRCLE, TOUCH, TYPE } from '../constants/theme';
import { AiCapabilities, SelectedMedia, StudioParams } from '../types/studio';
import { GlassSurface } from './GlassSurface';
import { StudioSlider } from './StudioSlider';
import { MediaPickerCard } from './MediaPickerCard';

export type SheetSection = 'tone' | 'fx';

interface StudioBottomSheetProps {
  visible: boolean;
  section: SheetSection;
  params: StudioParams;
  beat: SelectedMedia | null;
  trimStartText: string;
  trimEndText: string;
  aiCapabilities?: AiCapabilities;
  previewLoading: boolean;
  previewDirty: boolean;
  isPlaying: boolean;
  hasMedia: boolean;
  onChangeSection: (s: SheetSection) => void;
  onUpdateParam: <K extends keyof StudioParams>(key: K, val: StudioParams[K], commit?: boolean) => void;
  onCommitHistory: () => void;
  onSelectBeat: (beat: SelectedMedia | null) => void;
  onTrimStartChange: (v: string) => void;
  onTrimEndChange: (v: string) => void;
  onResetPreset: () => void;
  onSmartPlay: () => void;
  onClose: () => void;
}

function formatDbFrom100(val: number, maxDb: number): string {
  const db = (val / 100) * maxDb;
  const sign = db > 0.05 ? '+' : '';
  return `${sign}${db.toFixed(1)} dB`;
}

interface TogglePillProps {
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  active: boolean;
  onPress: () => void;
}

function TogglePill({ label, icon, active, onPress }: TogglePillProps) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.togglePill,
        active && styles.togglePillActive,
        pressed && { opacity: 0.78 },
      ]}
    >
      <Ionicons
        name={icon}
        size={17}
        color={active ? COLORS.accent : COLORS.labelSecondary}
      />
      <Text
        style={[styles.togglePillText, active && styles.togglePillTextActive]}
        numberOfLines={1}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function StudioBottomSheet({
  visible,
  section,
  params,
  beat,
  trimStartText,
  trimEndText,
  aiCapabilities,
  previewLoading,
  previewDirty,
  isPlaying,
  hasMedia,
  onChangeSection,
  onUpdateParam,
  onCommitHistory,
  onSelectBeat,
  onTrimStartChange,
  onTrimEndChange,
  onResetPreset,
  onSmartPlay,
  onClose,
}: StudioBottomSheetProps) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={styles.dismissArea} onPress={onClose} />

        <GlassSurface strong intensity={85} style={styles.sheet}>
          <View style={styles.grabberWrap}>
            <View style={styles.grabber} />
          </View>

          <View style={styles.header}>
            <Text style={styles.title}>Tinh chỉnh chuyên sâu</Text>
            <Pressable
              onPress={onClose}
              accessibilityLabel="Đóng bảng tinh chỉnh"
              style={({ pressed }) => [styles.closeBtn, pressed && { opacity: 0.7 }]}
            >
              <Ionicons name="close" size={22} color={COLORS.labelSecondary} />
            </Pressable>
          </View>

          {/* 2 Streamlined Tabs — zero duplicate controls with main screen */}
          <View style={styles.segmented}>
            {(
              [
                { id: 'tone', label: 'Âm sắc & Lọc' },
                { id: 'fx', label: beat ? 'Hiệu ứng & Beat •' : 'Hiệu ứng & Beat' },
              ] as { id: SheetSection; label: string }[]
            ).map((tab) => {
              const active = section === tab.id;
              return (
                <Pressable
                  key={tab.id}
                  onPress={() => onChangeSection(tab.id)}
                  style={[styles.segBtn, active && styles.segBtnActive]}
                >
                  <Text style={[styles.segText, active && styles.segTextActive]}>
                    {tab.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
          >
            {section === 'tone' ? (
              <View>
                <View style={styles.groupCard}>
                  <StudioSlider
                    label="Khử ồn nền (Denoise)"
                    value={params.denoise}
                    min={0}
                    max={100}
                    step={5}
                    unit="%"
                    onChange={(v) => onUpdateParam('denoise', v)}
                    onChangeComplete={onCommitHistory}
                  />
                  <View style={styles.divider} />
                  <StudioSlider
                    label="Khử vang sâu (De-reverb)"
                    value={params.dereverb}
                    min={0}
                    max={100}
                    step={5}
                    unit="%"
                    onChange={(v) => onUpdateParam('dereverb', v)}
                    onChangeComplete={onCommitHistory}
                  />
                  <View style={styles.divider} />
                  <StudioSlider
                    label="Độ ấm (160 Hz)"
                    value={params.warmth}
                    min={-100}
                    max={100}
                    step={5}
                    formatValue={(v) => formatDbFrom100(v, 6.5)}
                    onChange={(v) => onUpdateParam('warmth', v)}
                    onChangeComplete={onCommitHistory}
                  />
                  <View style={styles.divider} />
                  <StudioSlider
                    label="Độ sáng / Air (3.6 kHz)"
                    value={params.brightness}
                    min={-100}
                    max={100}
                    step={5}
                    formatValue={(v) => formatDbFrom100(v, 5.5)}
                    onChange={(v) => onUpdateParam('brightness', v)}
                    onChangeComplete={onCommitHistory}
                  />
                </View>

                <Text style={styles.subLabel}>CÔNG TẮC NHANH</Text>
                <View style={styles.toggleGrid}>
                  <TogglePill
                    label="Giảm xì s/x"
                    icon="sparkles-outline"
                    active={params.deess}
                    onPress={() => onUpdateParam('deess', !params.deess, true)}
                  />
                  <TogglePill
                    label="Chống vỡ mic"
                    icon="shield-checkmark-outline"
                    active={params.declip}
                    onPress={() => onUpdateParam('declip', !params.declip, true)}
                  />
                  <TogglePill
                    label="Chuẩn -14 LUFS"
                    icon="volume-high-outline"
                    active={params.loudnorm}
                    onPress={() => onUpdateParam('loudnorm', !params.loudnorm, true)}
                  />
                  {!beat ? (
                    <TogglePill
                      label={
                        aiCapabilities?.vocalSeparation === 'demucs'
                          ? 'Tách AI Demucs'
                          : 'Tách giọng loa'
                      }
                      icon="git-branch-outline"
                      active={params.isolateVocal}
                      onPress={() => onUpdateParam('isolateVocal', !params.isolateVocal, true)}
                    />
                  ) : null}
                </View>
              </View>
            ) : (
              <View>
                <View style={[styles.groupCard, { marginBottom: 14 }]}>
                  <StudioSlider
                    label="Vocal Doubler (Dày giọng Stereo)"
                    hint="Tách nhẹ L/R giúp giọng dày và rộng như phòng thu"
                    value={params.doubler}
                    min={0}
                    max={100}
                    step={2}
                    unit="%"
                    onChange={(v) => onUpdateParam('doubler', v)}
                    onChangeComplete={onCommitHistory}
                  />
                  <View style={styles.divider} />
                  <StudioSlider
                    label="Echo / Delay"
                    hint="Độ vọng nhịp 260 ms / 520 ms"
                    value={params.echo}
                    min={0}
                    max={100}
                    step={2}
                    unit="%"
                    onChange={(v) => onUpdateParam('echo', v)}
                    onChangeComplete={onCommitHistory}
                  />
                  <View style={styles.divider} />
                  <StudioSlider
                    label="Compressor (Đều giọng)"
                    hint="Giữ câu nhỏ rõ, câu cao không vỡ"
                    value={params.compression}
                    min={0}
                    max={100}
                    step={5}
                    unit="%"
                    onChange={(v) => onUpdateParam('compression', v)}
                    onChangeComplete={onCommitHistory}
                  />
                </View>

                <MediaPickerCard
                  title="Beat Karaoke (tuỳ chọn)"
                  subtitle="Nhận mọi định dạng nhạc: MP3, FLAC, OGG, M4A, WAV, WMA..."
                  media={beat}
                  acceptMode="audio-only"
                  onSelect={onSelectBeat}
                  onClear={() => onSelectBeat(null)}
                />

                {beat ? (
                  <View style={[styles.groupCard, { marginBottom: 14 }]}>
                    <StudioSlider
                      label="Căn trễ giọng (Sync)"
                      value={params.syncMs}
                      min={-1500}
                      max={1500}
                      step={10}
                      formatValue={(v) => `${v > 0 ? '+' : ''}${v} ms`}
                      onChange={(v) => onUpdateParam('syncMs', v)}
                      onChangeComplete={onCommitHistory}
                    />
                    <View style={styles.divider} />
                    <StudioSlider
                      label="Âm lượng Beat"
                      value={params.beatGain}
                      min={20}
                      max={150}
                      step={2}
                      unit="%"
                      onChange={(v) => onUpdateParam('beatGain', v)}
                      onChangeComplete={onCommitHistory}
                    />
                  </View>
                ) : null}

                <View style={styles.groupCard}>
                  <Text style={styles.trimHeading}>Cắt đoạn đầu / cuối</Text>
                  <Text style={[styles.trimLabel, { marginBottom: 10 }]}>
                    Hoặc kéo trực tiếp trên sóng âm bằng nút “Cắt”
                  </Text>
                  <View style={styles.trimRow}>
                    <View style={styles.trimCol}>
                      <Text style={styles.trimLabel}>Bắt đầu (giây)</Text>
                      <TextInput
                        value={trimStartText}
                        onChangeText={onTrimStartChange}
                        keyboardType="decimal-pad"
                        placeholder="0"
                        placeholderTextColor={COLORS.labelTertiary}
                        style={styles.trimInput}
                      />
                    </View>
                    <View style={styles.trimCol}>
                      <Text style={styles.trimLabel}>Kết thúc (0 = hết)</Text>
                      <TextInput
                        value={trimEndText}
                        onChangeText={onTrimEndChange}
                        keyboardType="decimal-pad"
                        placeholder="0"
                        placeholderTextColor={COLORS.labelTertiary}
                        style={styles.trimInput}
                      />
                    </View>
                  </View>
                </View>
              </View>
            )}
          </ScrollView>

          {/* Sticky Footer: Reset | Audition live right inside sheet | Done */}
          <View style={styles.footerBar}>
            <Pressable
              onPress={onResetPreset}
              accessibilityLabel="Đặt lại theo preset"
              style={({ pressed }) => [styles.footerSecondary, pressed && { opacity: 0.78 }]}
            >
              <Ionicons name="refresh-outline" size={18} color={COLORS.label} />
              <Text style={styles.footerSecondaryText}>Đặt lại</Text>
            </Pressable>

            <Pressable
              onPress={onSmartPlay}
              disabled={!hasMedia || previewLoading}
              style={({ pressed }) => [
                styles.footerPrimary,
                (!hasMedia || previewLoading) && { opacity: 0.5 },
                pressed && { opacity: 0.85 },
              ]}
            >
              {previewLoading ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Ionicons
                  name={isPlaying && !previewDirty ? 'pause' : 'play'}
                  size={18}
                  color="#FFFFFF"
                />
              )}
              <Text style={styles.footerPrimaryText}>
                {previewLoading
                  ? 'Đang tạo...'
                  : isPlaying && !previewDirty
                    ? 'Tạm dừng'
                    : 'Nghe thử'}
              </Text>
            </Pressable>

            <Pressable
              onPress={onClose}
              style={({ pressed }) => [styles.footerDone, pressed && { opacity: 0.78 }]}
            >
              <Text style={styles.footerDoneText}>Xong</Text>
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
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    justifyContent: 'flex-end',
  },
  dismissArea: {
    flex: 1,
  },
  sheet: {
    maxHeight: '84%',
    borderTopLeftRadius: RADIUS.sheet,
    borderTopRightRadius: RADIUS.sheet,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.hairlineStrong,
    paddingHorizontal: 16,
    paddingBottom: 20,
    ...SQUIRCLE,
  },
  grabberWrap: {
    alignItems: 'center',
    paddingTop: 10,
    paddingBottom: 4,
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
    marginBottom: 10,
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
  segmented: {
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.control,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.hairline,
    padding: 3,
    gap: 8,
    marginBottom: 14,
    ...SQUIRCLE,
  },
  segBtn: {
    flex: 1,
    minHeight: TOUCH.minSize - 6,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    ...SQUIRCLE,
  },
  segBtnActive: {
    backgroundColor: COLORS.surfaceElevated,
  },
  segText: {
    ...TYPE.subheadline,
    color: COLORS.labelSecondary,
    fontWeight: '600',
  },
  segTextActive: {
    color: COLORS.label,
  },
  scroll: {
    flexGrow: 0,
  },
  scrollContent: {
    paddingBottom: 14,
  },
  groupCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.hairline,
    padding: 14,
    ...SQUIRCLE,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: COLORS.hairline,
    marginVertical: 6,
  },
  subLabel: {
    ...TYPE.caption,
    color: COLORS.labelTertiary,
    fontWeight: '600',
    letterSpacing: 0.6,
    marginTop: 14,
    marginBottom: 8,
    marginLeft: 2,
  },
  toggleGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: TOUCH.gap,
  },
  togglePill: {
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
  togglePillActive: {
    backgroundColor: COLORS.accentSoft,
    borderColor: COLORS.accentBorder,
  },
  togglePillText: {
    ...TYPE.subheadline,
    color: COLORS.labelSecondary,
    fontWeight: '600',
  },
  togglePillTextActive: {
    color: COLORS.label,
  },
  trimHeading: {
    ...TYPE.subheadline,
    color: COLORS.label,
    fontWeight: '600',
    marginBottom: 10,
  },
  trimRow: {
    flexDirection: 'row',
    gap: TOUCH.gap,
  },
  trimCol: {
    flex: 1,
  },
  trimLabel: {
    ...TYPE.caption,
    color: COLORS.labelSecondary,
    marginBottom: 6,
  },
  trimInput: {
    ...TYPE.callout,
    ...TYPE.mono,
    minHeight: TOUCH.minSize,
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADIUS.control,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.hairlineStrong,
    paddingHorizontal: 12,
    color: COLORS.label,
    ...SQUIRCLE,
  },
  footerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: TOUCH.gap,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.hairline,
  },
  footerSecondary: {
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
  footerSecondaryText: {
    ...TYPE.subheadline,
    color: COLORS.label,
    fontWeight: '600',
  },
  footerPrimary: {
    flex: 1,
    minHeight: TOUCH.minSize,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 14,
    borderRadius: RADIUS.control,
    backgroundColor: COLORS.accentFill,
    ...SQUIRCLE,
  },
  footerPrimaryText: {
    ...TYPE.subheadline,
    color: '#FFFFFF',
    fontWeight: '600',
  },
  footerDone: {
    minHeight: TOUCH.minSize,
    minWidth: 68,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderRadius: RADIUS.control,
    backgroundColor: COLORS.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.hairlineStrong,
    ...SQUIRCLE,
  },
  footerDoneText: {
    ...TYPE.subheadline,
    color: COLORS.accent,
    fontWeight: '700',
  },
});
