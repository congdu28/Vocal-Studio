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
import { SoftGlassCard } from './GlassSurface';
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
 * Bảng chỉnh Soft Glass 4 tab gọn gàng đặt ngay dưới Timeline.
 * Loại bỏ chữ rườm rà, tăng khoảng thở và phản hồi 0ms realtime.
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
      {/* Floating Liquid Glass Pill Segmented Bar */}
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
        <SoftGlassCard style={styles.panel}>
          <View style={styles.presetHeaderRow}>
            <Text style={styles.panelLabel}>Chọn nhanh phong cách</Text>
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
            <Text style={styles.resetRowText}>Đặt lại theo Preset</Text>
          </Pressable>
        </SoftGlassCard>
      ) : null}

      {/* TAB 2: CƠ BẢN */}
      {activeTab === 'basic' ? (
        <SoftGlassCard style={styles.panel}>
          <StudioSlider
            label="Âm lượng giọng"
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
            label="Dày giọng (Doubler)"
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
        </SoftGlassCard>
      ) : null}

      {/* TAB 3: ÂM SẮC */}
      {activeTab === 'tone' ? (
        <SoftGlassCard style={styles.panel}>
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
            label="Độ sáng / Air"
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
            label="Khử ồn nền"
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
            label="Khử vang phòng"
            value={params.dereverb}
            min={0}
            max={100}
            step={5}
            unit="%"
            onChange={(v) => onUpdateParam('dereverb', v)}
            onChangeComplete={onCommitHistory}
          />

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
              label="-14 LUFS"
              icon="volume-high-outline"
              active={params.loudnorm}
              onPress={() => onUpdateParam('loudnorm', !params.loudnorm, true)}
            />
            {!beat ? (
              <TogglePill
                label={
                  aiCapabilities?.vocalSeparation === 'demucs'
                    ? 'AI Demucs'
                    : 'Tách giọng'
                }
                icon="git-branch-outline"
                active={params.isolateVocal}
                onPress={() => onIsolateToggle(!params.isolateVocal)}
              />
            ) : null}
          </View>
        </SoftGlassCard>
      ) : null}

      {/* TAB 4: HIỆU ỨNG */}
      {activeTab === 'fx' ? (
        <View style={{ gap: 14 }}>
          <SoftGlassCard style={styles.panel}>
            <StudioSlider
              label="Echo / Delay"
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
              value={params.compression}
              min={0}
              max={100}
              step={5}
              unit="%"
              onChange={(v) => onUpdateParam('compression', v)}
              onChangeComplete={onCommitHistory}
            />
          </SoftGlassCard>

          <MediaPickerCard
            title="Beat Karaoke"
            subtitle="Hòa giọng realtime trực tiếp với video"
            media={beat}
            acceptMode="audio-only"
            onSelect={onSelectBeat}
            onClear={() => onSelectBeat(null)}
          />

          {beat ? (
            <SoftGlassCard style={styles.panel}>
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
                label="Căn trễ (Sync)"
                value={params.syncMs}
                min={-1500}
                max={1500}
                step={10}
                formatValue={(v) => `${v > 0 ? '+' : ''}${v} ms`}
                onChange={(v) => onUpdateParam('syncMs', v)}
                onChangeComplete={onCommitHistory}
              />
            </SoftGlassCard>
          ) : null}

          <SoftGlassCard style={styles.panel}>
            <Text style={styles.trimHeading}>Cắt đoạn (giây)</Text>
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
          </SoftGlassCard>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  dock: {
    marginTop: 16,
  },
  segmented: {
    flexDirection: 'row',
    backgroundColor: COLORS.glassPill,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.hairline,
    borderTopColor: 'rgba(255, 255, 255, 0.16)',
    padding: 4,
    gap: 4,
    marginBottom: 14,
  },
  segBtn: {
    flex: 1,
    minHeight: 38,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segBtnActive: {
    backgroundColor: COLORS.glassPillActive,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.22)',
  },
  segText: {
    ...TYPE.footnote,
    color: COLORS.labelSecondary,
    fontWeight: '600',
  },
  segTextActive: {
    color: COLORS.label,
    fontWeight: '700',
  },
  panel: {
    padding: 16,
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
    marginBottom: 12,
  },
  panelLabel: {
    ...TYPE.footnote,
    color: COLORS.labelSecondary,
    fontWeight: '600',
  },
  linkText: {
    ...TYPE.caption,
    color: COLORS.accent,
    fontWeight: '600',
  },
  presetStrip: {
    paddingBottom: 14,
  },
  addPresetChip: {
    minHeight: TOUCH.minSize,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 16,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.accentSoft,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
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
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.glassPill,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.hairline,
  },
  resetRowText: {
    ...TYPE.footnote,
    color: COLORS.labelSecondary,
    fontWeight: '600',
  },
  toggleGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 12,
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
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.glassPill,
    borderWidth: 1,
    borderColor: COLORS.hairline,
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
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: RADIUS.control,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.hairlineStrong,
    paddingHorizontal: 14,
    color: COLORS.label,
    ...SQUIRCLE,
  },
});
