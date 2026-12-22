import React, { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADIUS, SQUIRCLE, TOUCH, TYPE } from '../constants/theme';
import { AiCapabilities, SelectedMedia, StudioParams, StudioPreset } from '../types/studio';
import { PresetCard } from './PresetCard';
import { StudioSlider } from './StudioSlider';
import { MediaPickerCard } from './MediaPickerCard';

export type DockTab = 'preset' | 'basic' | 'tone' | 'fx';

interface StudioEditorDockProps {
  presets: StudioPreset[];
  customPresetsCount: number;
  params: StudioParams;
  beat: SelectedMedia | null;
  trimStartText: string;
  trimEndText: string;
  aiCapabilities?: AiCapabilities;
  onSelectPreset: (preset: StudioPreset) => void;
  onOpenSavePreset: () => void;
  onUpdateParam: <K extends keyof StudioParams>(key: K, val: StudioParams[K], commit?: boolean) => void;
  onCommitHistory: () => void;
  onPitchCommit: (pitch: number) => void;
  onIsolateToggle: (next: boolean) => void;
  onSelectBeat: (beat: SelectedMedia | null) => void;
  onTrimStartChange: (v: string) => void;
  onTrimEndChange: (v: string) => void;
  onResetPreset: () => void;
}

function formatVolumeDb(gainPct: number): string {
  if (gainPct <= 0) return '-∞ dB';
  const db = 20 * Math.log10(gainPct / 100);
  const sign = db > 0.05 ? '+' : '';
  return `${sign}${db.toFixed(1)} dB`;
}

function formatPitch(st: number): string {
  if (Math.abs(st) < 0.05) return '0.0 st';
  return `${st > 0 ? '+' : ''}${st.toFixed(1)} st`;
}

function formatDbFrom100(val: number, maxDb: number): string {
  const db = (val / 100) * maxDb;
  const sign = db > 0.05 ? '+' : '';
  return `${sign}${db.toFixed(1)} dB`;
}

function TogglePill({
  label,
  icon,
  active,
  onPress,
}: {
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  active: boolean;
  onPress: () => void;
}) {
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

const TABS: { id: DockTab; label: string }[] = [
  { id: 'preset', label: 'Preset' },
  { id: 'basic', label: 'Cơ bản' },
  { id: 'tone', label: 'Âm sắc' },
  { id: 'fx', label: 'Hiệu ứng' },
];

/**
 * Bảng chỉnh Studio 4 tab liền mạch đặt ngay dưới Video & Timeline (CapCut / Logic Pro style).
 * Mọi thao tác chỉnh Slider nghe thấy ngay 0ms trong lúc video vẫn đang phát!
 */
export function StudioEditorDock({
  presets,
  customPresetsCount,
  params,
  beat,
  trimStartText,
  trimEndText,
  aiCapabilities,
  onSelectPreset,
  onOpenSavePreset,
  onUpdateParam,
  onCommitHistory,
  onPitchCommit,
  onIsolateToggle,
  onSelectBeat,
  onTrimStartChange,
  onTrimEndChange,
  onResetPreset,
}: StudioEditorDockProps) {
  const [activeTab, setActiveTab] = useState<DockTab>('basic');

  return (
    <View style={styles.dock}>
      {/* 4-Tab Apple HIG Segmented Bar */}
      <View style={styles.segmented}>
        {TABS.map((tab) => {
          const active = activeTab === tab.id;
          const label = tab.id === 'fx' && beat ? `${tab.label} •` : tab.label;
          return (
            <Pressable
              key={tab.id}
              onPress={() => setActiveTab(tab.id)}
              style={[styles.segBtn, active && styles.segBtnActive]}
            >
              <Text style={[styles.segText, active && styles.segTextActive]}>
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* TAB 1: PRESET */}
      {activeTab === 'preset' ? (
        <View style={styles.panel}>
          <View style={styles.presetHeaderRow}>
            <Text style={styles.panelHint}>
              Chạm để áp dụng ngay — không ngắt video
            </Text>
            {customPresetsCount > 0 ? (
              <Pressable onPress={onOpenSavePreset} hitSlop={8}>
                <Text style={styles.linkText}>{`Quản lý (${customPresetsCount})`}</Text>
              </Pressable>
            ) : null}
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.presetStrip}
          >
            {presets.map((preset) => (
              <PresetCard
                key={preset.id}
                preset={preset}
                active={params.presetId === preset.id}
                onPress={() => onSelectPreset(preset)}
                onLongPress={preset.isCustom ? onOpenSavePreset : undefined}
              />
            ))}
            <Pressable
              onPress={onOpenSavePreset}
              accessibilityLabel="Lưu preset cá nhân"
              style={({ pressed }) => [styles.addPresetChip, pressed && { opacity: 0.78 }]}
            >
              <Ionicons name="add" size={18} color={COLORS.accent} />
              <Text style={styles.addPresetText}>Lưu</Text>
            </Pressable>
          </ScrollView>

          <Pressable
            onPress={onResetPreset}
            style={({ pressed }) => [styles.resetRowBtn, pressed && { opacity: 0.76 }]}
          >
            <Ionicons name="refresh-outline" size={17} color={COLORS.labelSecondary} />
            <Text style={styles.resetRowText}>Đặt lại thông số theo Preset đang chọn</Text>
          </Pressable>
        </View>
      ) : null}

      {/* TAB 2: CƠ BẢN */}
      {activeTab === 'basic' ? (
        <View style={styles.panel}>
          <StudioSlider
            label="Âm lượng giọng (Volume)"
            value={params.vocalGain}
            min={20}
            max={180}
            step={2}
            formatValue={formatVolumeDb}
            onChange={(v) => onUpdateParam('vocalGain', v)}
            onChangeComplete={onCommitHistory}
          />
          <View style={styles.divider} />
          <StudioSlider
            label="Độ vang (Reverb)"
            hint="Không gian phòng thu vang mượt"
            value={params.reverb}
            min={0}
            max={100}
            step={2}
            unit="%"
            onChange={(v) => onUpdateParam('reverb', v)}
            onChangeComplete={onCommitHistory}
          />
          <View style={styles.divider} />
          <StudioSlider
            label="Vocal Doubler (Dày giọng)"
            hint="Tách nhẹ L/R giúp giọng dày & rộng hơn"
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
            label="Pitch / Tone"
            hint="Thả tay để áp dụng đổi tone cho toàn bài"
            value={params.pitchSemitones}
            min={-6}
            max={6}
            step={0.5}
            formatValue={formatPitch}
            onChange={(v) => onUpdateParam('pitchSemitones', v)}
            onChangeComplete={() => {
              onCommitHistory();
              onPitchCommit(params.pitchSemitones);
            }}
          />
        </View>
      ) : null}

      {/* TAB 3: ÂM SẮC & LỌC */}
      {activeTab === 'tone' ? (
        <View style={styles.panel}>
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
          <View style={styles.divider} />
          <StudioSlider
            label="Khử ồn nền (Denoise)"
            hint="Lọc ù trầm realtime; xuất file sẽ khử sâu bằng FFT"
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
            label="Khử vang phòng (De-reverb)"
            value={params.dereverb}
            min={0}
            max={100}
            step={5}
            unit="%"
            onChange={(v) => onUpdateParam('dereverb', v)}
            onChangeComplete={onCommitHistory}
          />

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
                onPress={() => onIsolateToggle(!params.isolateVocal)}
              />
            ) : null}
          </View>
        </View>
      ) : null}

      {/* TAB 4: HIỆU ỨNG & BEAT */}
      {activeTab === 'fx' ? (
        <View style={{ gap: 12 }}>
          <View style={styles.panel}>
            <StudioSlider
              label="Echo / Delay"
              hint="Độ vọng nhịp 260 ms"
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
            title="Beat Karaoke (tùy chọn)"
            subtitle="Thêm beat để hòa giọng realtime trực tiếp với video"
            media={beat}
            acceptMode="audio-only"
            onSelect={onSelectBeat}
            onClear={() => onSelectBeat(null)}
          />

          {beat ? (
            <View style={styles.panel}>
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
              <View style={styles.divider} />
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
            </View>
          ) : null}

          <View style={styles.panel}>
            <Text style={styles.trimHeading}>Cắt đoạn đầu / cuối (giây)</Text>
            <Text style={styles.trimHint}>
              Hoặc bấm biểu tượng cây kéo trên thanh sóng âm để kéo trực tiếp
            </Text>
            <View style={styles.trimRow}>
              <View style={styles.trimCol}>
                <Text style={styles.trimLabel}>Bắt đầu</Text>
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
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  dock: {
    marginTop: 14,
  },
  segmented: {
    flexDirection: 'row',
    backgroundColor: COLORS.stage,
    borderRadius: RADIUS.control,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.hairline,
    padding: 3,
    gap: 4,
    marginBottom: 12,
    ...SQUIRCLE,
  },
  segBtn: {
    flex: 1,
    minHeight: TOUCH.minSize - 4,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    ...SQUIRCLE,
  },
  segBtnActive: {
    backgroundColor: COLORS.surfaceElevated,
  },
  segText: {
    ...TYPE.footnote,
    color: COLORS.labelSecondary,
    fontWeight: '600',
  },
  segTextActive: {
    color: COLORS.accent,
    fontWeight: '700',
  },
  panel: {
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
  presetHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  panelHint: {
    ...TYPE.caption,
    color: COLORS.labelSecondary,
    flex: 1,
  },
  linkText: {
    ...TYPE.caption,
    color: COLORS.accent,
    fontWeight: '600',
  },
  presetStrip: {
    paddingBottom: 12,
  },
  addPresetChip: {
    minHeight: TOUCH.minSize,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 14,
    borderRadius: RADIUS.control,
    backgroundColor: COLORS.accentSoft,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    ...SQUIRCLE,
  },
  addPresetText: {
    ...TYPE.subheadline,
    color: COLORS.accent,
    fontWeight: '600',
  },
  resetRowBtn: {
    minHeight: TOUCH.minSize,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    borderRadius: RADIUS.control,
    backgroundColor: COLORS.stage,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.hairline,
    ...SQUIRCLE,
  },
  resetRowText: {
    ...TYPE.footnote,
    color: COLORS.labelSecondary,
    fontWeight: '600',
  },
  subLabel: {
    ...TYPE.caption,
    color: COLORS.labelTertiary,
    fontWeight: '600',
    letterSpacing: 0.6,
    marginTop: 14,
    marginBottom: 8,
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
    backgroundColor: COLORS.stage,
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
    marginBottom: 3,
  },
  trimHint: {
    ...TYPE.caption,
    color: COLORS.labelSecondary,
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
    backgroundColor: COLORS.stage,
    borderRadius: RADIUS.control,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.hairlineStrong,
    paddingHorizontal: 12,
    color: COLORS.label,
    ...SQUIRCLE,
  },
});
