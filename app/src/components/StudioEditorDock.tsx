import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { COLORS, RADIUS, SQUIRCLE, TOUCH, TYPE } from '../constants/theme';
import {
  ASPECT_RATIO_OPTIONS,
  FIT_MODE_OPTIONS,
  formatSpeed,
  hasActiveTextLayers,
  hasActiveVideoEdits,
  SPEED_PRESETS,
  TEXT_BG_SWATCHES,
  TEXT_COLOR_SWATCHES,
  TEXT_STYLE_PRESETS,
  VIDEO_FILTER_PRESETS,
} from '../constants/videoEdit';
import {
  AiCapabilities,
  SelectedMedia,
  StudioParams,
  StudioPreset,
  VideoEditParams,
  VideoTextLayer,
} from '../types/studio';
import { SoftGlassCard } from './GlassSurface';
import { PresetCard } from './PresetCard';
import { StudioSlider } from './StudioSlider';
import { MediaPickerCard } from './MediaPickerCard';

export type DockMode = 'vocal' | 'video';
export type DockTab = 'preset' | 'basic' | 'tone' | 'fx';
export type VideoTab = 'frame' | 'speed' | 'filter' | 'adjust' | 'text';

interface StudioEditorDockProps {
  isVideo: boolean;
  presets: StudioPreset[];
  customPresetsCount: number;
  params: StudioParams;
  beat: SelectedMedia | null;
  trimStartText: string;
  trimEndText: string;
  aiCapabilities?: AiCapabilities;
  currentTimeSec: number;
  selectedTextLayerId: string | null;
  framePreviewLoading?: boolean;
  onSelectPreset: (preset: StudioPreset) => void;
  onOpenSavePreset: () => void;
  onUpdateParam: <K extends keyof StudioParams>(key: K, val: StudioParams[K], commit?: boolean) => void;
  onUpdateVideoParam: <K extends keyof VideoEditParams>(
    key: K,
    val: VideoEditParams[K],
    commit?: boolean
  ) => void;
  onCommitHistory: () => void;
  onPitchCommit: (pitch: number) => void;
  onSpeedCommit: (speed: number) => void;
  onPreservePitchToggle: (next: boolean) => void;
  onIsolateToggle: (next: boolean) => void;
  onSelectBeat: (beat: SelectedMedia | null) => void;
  onTrimStartChange: (v: string) => void;
  onTrimEndChange: (v: string) => void;
  onResetPreset: () => void;
  onResetVideo: () => void;
  onResetVideoColor: () => void;
  onRequestFramePreview: () => void;
  onSelectTextLayer: (id: string | null) => void;
  onAddTextLayer: () => void;
  onUpdateTextLayer: (id: string, patch: Partial<VideoTextLayer>, commit?: boolean) => void;
  onDeleteTextLayer: (id: string) => void;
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

function formatSigned(val: number): string {
  const r = Math.round(val);
  return r > 0 ? `+${r}` : String(r);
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

const VOCAL_TABS: { id: DockTab; label: string }[] = [
  { id: 'preset', label: 'Preset' },
  { id: 'basic', label: 'Cơ bản' },
  { id: 'tone', label: 'Âm sắc' },
  { id: 'fx', label: 'Hiệu ứng' },
];

const VIDEO_TABS: { id: VideoTab; label: string }[] = [
  { id: 'frame', label: 'Khung' },
  { id: 'speed', label: 'Tốc độ' },
  { id: 'filter', label: 'Bộ lọc' },
  { id: 'adjust', label: 'Màu' },
  { id: 'text', label: 'Chữ' },
];

/**
 * Bảng chỉnh Soft Glass 2 chế độ (Giọng hát | Video) đặt gọn ngay dưới Timeline.
 */
export function StudioEditorDock({
  isVideo,
  presets,
  customPresetsCount,
  params,
  beat,
  trimStartText,
  trimEndText,
  aiCapabilities,
  currentTimeSec,
  selectedTextLayerId,
  framePreviewLoading,
  onSelectPreset,
  onOpenSavePreset,
  onUpdateParam,
  onUpdateVideoParam,
  onCommitHistory,
  onPitchCommit,
  onSpeedCommit,
  onPreservePitchToggle,
  onIsolateToggle,
  onSelectBeat,
  onTrimStartChange,
  onTrimEndChange,
  onResetPreset,
  onResetVideo,
  onResetVideoColor,
  onRequestFramePreview,
  onSelectTextLayer,
  onAddTextLayer,
  onUpdateTextLayer,
  onDeleteTextLayer,
}: StudioEditorDockProps) {
  const [dockMode, setDockMode] = useState<DockMode>('vocal');
  const [activeTab, setActiveTab] = useState<DockTab>('basic');
  const [videoTab, setVideoTab] = useState<VideoTab>('frame');

  const textLayers = params.video.textLayers || [];
  const selectedLayer =
    textLayers.find((layer) => layer.id === selectedTextLayerId) || textLayers[0] || null;
  const [startText, setStartText] = useState(() =>
    selectedLayer ? String(selectedLayer.startSec) : '0'
  );
  const [endText, setEndText] = useState(() =>
    selectedLayer ? String(selectedLayer.endSec) : '0'
  );

  const lastLayerIdRef = React.useRef<string | null>(selectedLayer?.id ?? null);

  useEffect(() => {
    if (!isVideo && dockMode === 'video') {
      setDockMode('vocal');
    }
  }, [isVideo, dockMode]);

  useEffect(() => {
    const nextId = selectedLayer?.id ?? null;
    const nextStart = selectedLayer ? selectedLayer.startSec : 0;
    const nextEnd = selectedLayer ? selectedLayer.endSec : 0;
    if (lastLayerIdRef.current !== nextId) {
      lastLayerIdRef.current = nextId;
      setStartText(String(nextStart));
      setEndText(String(nextEnd));
      return;
    }
    setStartText((prev) => {
      const parsed = parseFloat(prev.trim().replace(',', '.'));
      if (Number.isFinite(parsed) && Math.abs(parsed - nextStart) < 0.001) return prev;
      return String(nextStart);
    });
    setEndText((prev) => {
      const parsed = parseFloat(prev.trim().replace(',', '.'));
      if (Number.isFinite(parsed) && Math.abs(parsed - nextEnd) < 0.001) return prev;
      return String(nextEnd);
    });
  }, [selectedLayer?.id, selectedLayer?.startSec, selectedLayer?.endSec]);

  const videoActive = hasActiveVideoEdits(params.video);
  const textActive = hasActiveTextLayers(params.video);
  const effectiveMode: DockMode = isVideo ? dockMode : 'vocal';

  const renderTrueColorRow = () =>
    Platform.OS !== 'web' ? (
      <Pressable
        onPress={onRequestFramePreview}
        disabled={framePreviewLoading}
        style={({ pressed }) => [
          styles.trueColorRowBtn,
          pressed && { opacity: 0.78 },
        ]}
      >
        {framePreviewLoading ? (
          <ActivityIndicator size="small" color={COLORS.accent} />
        ) : (
          <Ionicons name="color-wand-outline" size={17} color={COLORS.accent} />
        )}
        <Text style={styles.trueColorRowText}>
          {framePreviewLoading ? 'Đang kết xuất khung hình...' : 'Xem màu thật (FFmpeg)'}
        </Text>
      </Pressable>
    ) : null;

  return (
    <View style={styles.dock}>
      {/* Top Mode Switcher: Giọng hát | Video (only visible for video files) */}
      {isVideo ? (
        <View style={styles.modeSwitchWrap}>
          <Pressable
            onPress={() => setDockMode('vocal')}
            style={[
              styles.modeBtn,
              effectiveMode === 'vocal' && styles.modeBtnActive,
            ]}
          >
            <Ionicons
              name="mic-outline"
              size={16}
              color={effectiveMode === 'vocal' ? COLORS.label : COLORS.labelSecondary}
            />
            <Text
              style={[
                styles.modeText,
                effectiveMode === 'vocal' && styles.modeTextActive,
              ]}
            >
              Giọng hát
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setDockMode('video')}
            style={[
              styles.modeBtn,
              effectiveMode === 'video' && styles.modeBtnActive,
            ]}
          >
            <Ionicons
              name="film-outline"
              size={16}
              color={effectiveMode === 'video' ? COLORS.label : COLORS.labelSecondary}
            />
            <Text
              style={[
                styles.modeText,
                effectiveMode === 'video' && styles.modeTextActive,
              ]}
            >
              Video
            </Text>
            {videoActive ? <View style={styles.modeDot} /> : null}
          </Pressable>
        </View>
      ) : null}

      {effectiveMode === 'vocal' ? (
        <>
          {/* Floating Liquid Glass Pill Segmented Bar (Vocal) */}
          <View style={styles.segmented}>
            {VOCAL_TABS.map((tab) => {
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
                onChangeComplete={(val) => {
                  onCommitHistory();
                  onPitchCommit(val);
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
        </>
      ) : (
        <>
          {/* Floating Liquid Glass Pill Segmented Bar (Video) */}
          <View style={styles.segmented}>
            {VIDEO_TABS.map((tab) => {
              const active = videoTab === tab.id;
              const label = tab.id === 'text' && textActive ? `${tab.label} •` : tab.label;
              return (
                <Pressable
                  key={tab.id}
                  onPress={() => setVideoTab(tab.id)}
                  style={[styles.segBtn, active && styles.segBtnActive]}
                >
                  <Text
                    style={[styles.segText, active && styles.segTextActive]}
                    numberOfLines={1}
                  >
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* VIDEO TAB 1: KHUNG HÌNH */}
          {videoTab === 'frame' ? (
            <SoftGlassCard style={styles.panel}>
              <Text style={styles.panelLabel}>Tỉ lệ khung hình</Text>
              <View style={styles.ratioGrid}>
                {ASPECT_RATIO_OPTIONS.map((opt) => {
                  const active = params.video.aspectRatio === opt.id;
                  return (
                    <Pressable
                      key={opt.id}
                      onPress={() => onUpdateVideoParam('aspectRatio', opt.id, true)}
                      style={({ pressed }) => [
                        styles.ratioChip,
                        active && styles.ratioChipActive,
                        pressed && { opacity: 0.78 },
                      ]}
                    >
                      <Text
                        style={[
                          styles.ratioChipLabel,
                          active && styles.ratioChipLabelActive,
                        ]}
                      >
                        {opt.label}
                      </Text>
                      <Text style={styles.ratioChipHint} numberOfLines={1}>
                        {opt.hint}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {params.video.aspectRatio !== 'original' ? (
                <View style={{ marginTop: 14 }}>
                  <Text style={styles.panelLabel}>Kiểu lấp khung</Text>
                  <View style={styles.fitSegment}>
                    {FIT_MODE_OPTIONS.map((opt) => {
                      const active = params.video.fitMode === opt.id;
                      return (
                        <Pressable
                          key={opt.id}
                          onPress={() => onUpdateVideoParam('fitMode', opt.id, true)}
                          style={[styles.fitBtn, active && styles.fitBtnActive]}
                        >
                          <Text style={[styles.fitText, active && styles.fitTextActive]}>
                            {opt.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              ) : null}

              <Pressable
                onPress={onResetVideo}
                style={({ pressed }) => [
                  styles.resetRowBtn,
                  { marginTop: 14 },
                  pressed && { opacity: 0.76 },
                ]}
              >
                <Ionicons name="refresh-outline" size={17} color={COLORS.labelSecondary} />
                <Text style={styles.resetRowText}>Đặt lại toàn bộ Video</Text>
              </Pressable>
            </SoftGlassCard>
          ) : null}

          {/* VIDEO TAB 2: TỐC ĐỘ */}
          {videoTab === 'speed' ? (
            <SoftGlassCard style={styles.panel}>
              <Text style={styles.panelLabel}>Chọn nhanh tốc độ phát</Text>
              <View style={styles.speedPresetRow}>
                {SPEED_PRESETS.map((spd) => {
                  const active = Math.abs(params.video.speed - spd) < 0.02;
                  return (
                    <Pressable
                      key={spd}
                      onPress={() => {
                        onUpdateVideoParam('speed', spd, true);
                        onSpeedCommit(spd);
                      }}
                      style={({ pressed }) => [
                        styles.speedChip,
                        active && styles.speedChipActive,
                        pressed && { opacity: 0.78 },
                      ]}
                    >
                      <Text
                        style={[
                          styles.speedChipText,
                          active && styles.speedChipTextActive,
                        ]}
                      >
                        {formatSpeed(spd)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <View style={styles.divider} />

              <StudioSlider
                label="Tốc độ video"
                value={params.video.speed}
                min={0.5}
                max={2.0}
                step={0.05}
                formatValue={formatSpeed}
                onChange={(v) => onUpdateVideoParam('speed', Number(v.toFixed(2)))}
                onChangeComplete={(val) => {
                  onCommitHistory();
                  onSpeedCommit(val);
                }}
              />

              <View style={{ marginTop: 12 }}>
                <TogglePill
                  label="Giữ cao độ giọng"
                  icon="musical-note-outline"
                  active={params.video.preservePitch}
                  onPress={() => onPreservePitchToggle(!params.video.preservePitch)}
                />
                <Text style={styles.speedHint}>
                  {params.video.preservePitch
                    ? 'Tua nhanh/chậm nhưng giọng vẫn giữ đúng tông tự nhiên.'
                    : 'Hiệu ứng Slowed / Nightcore: tốc độ kéo theo độ trầm bổng.'}
                </Text>
              </View>
            </SoftGlassCard>
          ) : null}

          {/* VIDEO TAB 3: BỘ LỌC */}
          {videoTab === 'filter' ? (
            <SoftGlassCard style={styles.panel}>
              <Text style={styles.panelLabel}>Bộ lọc màu điện ảnh</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.filterStrip}
              >
                {VIDEO_FILTER_PRESETS.map((preset) => {
                  const active = params.video.filterPreset === preset.id;
                  return (
                    <Pressable
                      key={preset.id}
                      onPress={() => onUpdateVideoParam('filterPreset', preset.id, true)}
                      style={({ pressed }) => [
                        styles.filterCard,
                        active && styles.filterCardActive,
                        pressed && { opacity: 0.8 },
                      ]}
                    >
                      <LinearGradient
                        colors={preset.swatch}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                        style={styles.filterSwatch}
                      />
                      <Text
                        style={[
                          styles.filterLabel,
                          active && styles.filterLabelActive,
                        ]}
                        numberOfLines={1}
                      >
                        {preset.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              {renderTrueColorRow()}
            </SoftGlassCard>
          ) : null}

          {/* VIDEO TAB 4: CHỈNH MÀU */}
          {videoTab === 'adjust' ? (
            <SoftGlassCard style={styles.panel}>
              <StudioSlider
                label="Độ sáng"
                value={params.video.brightness}
                min={-50}
                max={50}
                step={2}
                formatValue={formatSigned}
                onChange={(v) => onUpdateVideoParam('brightness', v)}
                onChangeComplete={onCommitHistory}
              />
              <View style={styles.divider} />
              <StudioSlider
                label="Tương phản"
                value={params.video.contrast}
                min={-50}
                max={50}
                step={2}
                formatValue={formatSigned}
                onChange={(v) => onUpdateVideoParam('contrast', v)}
                onChangeComplete={onCommitHistory}
              />
              <View style={styles.divider} />
              <StudioSlider
                label="Bão hòa"
                value={params.video.saturation}
                min={-100}
                max={100}
                step={5}
                formatValue={formatSigned}
                onChange={(v) => onUpdateVideoParam('saturation', v)}
                onChangeComplete={onCommitHistory}
              />
              <View style={styles.divider} />
              <StudioSlider
                label="Nhiệt độ màu"
                value={params.video.temperature}
                min={-50}
                max={50}
                step={2}
                formatValue={formatSigned}
                onChange={(v) => onUpdateVideoParam('temperature', v)}
                onChangeComplete={onCommitHistory}
              />
              <View style={styles.divider} />
              <StudioSlider
                label="Độ nét"
                value={params.video.sharpen}
                min={0}
                max={100}
                step={5}
                unit="%"
                onChange={(v) => onUpdateVideoParam('sharpen', v)}
                onChangeComplete={onCommitHistory}
              />
              <View style={styles.divider} />
              <StudioSlider
                label="Viền tối (Vignette)"
                value={params.video.vignette}
                min={0}
                max={100}
                step={5}
                unit="%"
                onChange={(v) => onUpdateVideoParam('vignette', v)}
                onChangeComplete={onCommitHistory}
              />

              <View style={styles.adjustFooter}>
                {renderTrueColorRow()}
                <Pressable
                  onPress={onResetVideoColor}
                  style={({ pressed }) => [
                    styles.resetRowBtn,
                    pressed && { opacity: 0.76 },
                  ]}
                >
                  <Ionicons name="refresh-outline" size={17} color={COLORS.labelSecondary} />
                  <Text style={styles.resetRowText}>Đặt lại màu</Text>
                </Pressable>
              </View>
            </SoftGlassCard>
          ) : null}

          {/* VIDEO TAB 5: CHỮ */}
          {videoTab === 'text' ? (
            <SoftGlassCard style={styles.panel}>
              <View style={styles.presetHeaderRow}>
                <Text style={[styles.panelLabel, { marginBottom: 0 }]}>
                  {`Lớp chữ (${textLayers.length})`}
                </Text>
                <Pressable
                  onPress={onAddTextLayer}
                  disabled={textLayers.length >= 12}
                  style={({ pressed }) => [
                    styles.addTextBtn,
                    textLayers.length >= 12 && { opacity: 0.45 },
                    pressed && { opacity: 0.78 },
                  ]}
                >
                  <Ionicons name="add" size={16} color={COLORS.accent} />
                  <Text style={styles.addTextBtnLabel}>
                    {textLayers.length >= 12 ? 'Tối đa 12' : 'Thêm chữ'}
                  </Text>
                </Pressable>
              </View>

              {textLayers.length === 0 ? (
                <View style={styles.emptyTextState}>
                  <Ionicons name="text-outline" size={26} color={COLORS.labelTertiary} />
                  <Text style={styles.emptyTextTitle}>Chưa có lớp chữ nào</Text>
                  <Text style={styles.emptyTextSub}>
                    Thêm tên bài hát, ca sĩ hoặc phụ đề tiếng Việt rồi kéo thả trực tiếp trên video.
                  </Text>
                </View>
              ) : (
                <>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.layerChipStrip}
                  >
                    {textLayers.map((layer, idx) => {
                      const active = selectedLayer?.id === layer.id;
                      const snippet = layer.text.replace(/\s+/g, ' ').trim();
                      const label = snippet
                        ? snippet.length > 16
                          ? `${snippet.slice(0, 16)}…`
                          : snippet
                        : `Chữ ${idx + 1}`;
                      return (
                        <Pressable
                          key={layer.id}
                          onPress={() => onSelectTextLayer(layer.id)}
                          style={({ pressed }) => [
                            styles.layerChip,
                            active && styles.layerChipActive,
                            pressed && { opacity: 0.78 },
                          ]}
                        >
                          <Text
                            style={[
                              styles.layerChipText,
                              active && styles.layerChipTextActive,
                            ]}
                            numberOfLines={1}
                          >
                            {label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>

                  {selectedLayer ? (
                    <View style={{ gap: 14, marginTop: 12 }}>
                      <View>
                        <Text style={styles.panelLabel}>Nội dung tiếng Việt</Text>
                        <TextInput
                          value={selectedLayer.text}
                          onChangeText={(text) =>
                            onUpdateTextLayer(selectedLayer.id, { text }, false)
                          }
                          onBlur={onCommitHistory}
                          placeholder="Nhập lời bài hát, tên ca sĩ..."
                          placeholderTextColor={COLORS.labelTertiary}
                          multiline
                          maxLength={240}
                          style={styles.textOverlayInput}
                        />
                      </View>

                      <View>
                        <Text style={styles.panelLabel}>Kiểu chữ</Text>
                        <ScrollView
                          horizontal
                          showsHorizontalScrollIndicator={false}
                          contentContainerStyle={styles.textStyleStrip}
                        >
                          {TEXT_STYLE_PRESETS.map((preset) => {
                            const active = selectedLayer.stylePreset === preset.id;
                            return (
                              <Pressable
                                key={preset.id}
                                onPress={() =>
                                  onUpdateTextLayer(
                                    selectedLayer.id,
                                    {
                                      stylePreset: preset.id,
                                      color: preset.color,
                                      bgColor: preset.bgColor,
                                      bgOpacity: preset.bgOpacity,
                                      outlineColor: preset.outlineColor,
                                      outlineWidth: preset.outlineWidth,
                                      bold: preset.bold,
                                      italic: preset.italic,
                                    },
                                    true
                                  )
                                }
                                style={({ pressed }) => [
                                  styles.textStyleChip,
                                  active && styles.textStyleChipActive,
                                  pressed && { opacity: 0.8 },
                                ]}
                              >
                                <View
                                  style={[
                                    styles.textStylePreviewBox,
                                    preset.bgColor
                                      ? { backgroundColor: preset.bgColor }
                                      : { backgroundColor: 'rgba(15, 23, 42, 0.85)' },
                                  ]}
                                >
                                  <Text
                                    style={{
                                      color: preset.color,
                                      fontSize: 15,
                                      fontWeight: preset.bold ? '700' : '400',
                                      fontStyle: preset.italic ? 'italic' : 'normal',
                                      textShadowColor: preset.outlineColor,
                                      textShadowOffset: { width: 0, height: 1 },
                                      textShadowRadius: preset.outlineWidth > 0 ? 3 : 0,
                                    }}
                                  >
                                    Aa
                                  </Text>
                                </View>
                                <Text
                                  style={[
                                    styles.textStyleChipLabel,
                                    active && styles.textStyleChipLabelActive,
                                  ]}
                                  numberOfLines={1}
                                >
                                  {preset.label}
                                </Text>
                              </Pressable>
                            );
                          })}
                        </ScrollView>
                      </View>

                      <StudioSlider
                        label="Cỡ chữ"
                        value={selectedLayer.fontSize}
                        min={24}
                        max={96}
                        step={2}
                        unit="px"
                        onChange={(v) =>
                          onUpdateTextLayer(selectedLayer.id, { fontSize: v }, false)
                        }
                        onChangeComplete={onCommitHistory}
                      />

                      <View style={styles.swatchSection}>
                        <Text style={styles.panelLabel}>Màu chữ</Text>
                        <View style={styles.swatchRow}>
                          {TEXT_COLOR_SWATCHES.map((hex) => {
                            const active =
                              selectedLayer.color.toUpperCase() === hex.toUpperCase();
                            return (
                              <Pressable
                                key={hex}
                                onPress={() =>
                                  onUpdateTextLayer(selectedLayer.id, { color: hex }, true)
                                }
                                style={[
                                  styles.swatchCircle,
                                  { backgroundColor: hex },
                                  active && styles.swatchCircleActive,
                                ]}
                              >
                                {active ? (
                                  <Ionicons
                                    name="checkmark"
                                    size={14}
                                    color={hex === '#FFFFFF' || hex === '#FFD60A' ? '#111827' : '#FFFFFF'}
                                  />
                                ) : null}
                              </Pressable>
                            );
                          })}
                        </View>
                      </View>

                      <View style={styles.swatchSection}>
                        <Text style={styles.panelLabel}>Màu nền</Text>
                        <View style={styles.swatchRow}>
                          {TEXT_BG_SWATCHES.map((hex) => {
                            const active =
                              hex === null
                                ? !selectedLayer.bgColor
                                : selectedLayer.bgColor?.toUpperCase() === hex.toUpperCase();
                            return (
                              <Pressable
                                key={hex ?? 'none'}
                                onPress={() => {
                                  if (hex === null) {
                                    onUpdateTextLayer(
                                      selectedLayer.id,
                                      { bgColor: null, bgOpacity: 0 },
                                      true
                                    );
                                  } else {
                                    onUpdateTextLayer(
                                      selectedLayer.id,
                                      {
                                        bgColor: hex,
                                        bgOpacity:
                                          selectedLayer.bgOpacity > 0
                                            ? selectedLayer.bgOpacity
                                            : 65,
                                      },
                                      true
                                    );
                                  }
                                }}
                                style={[
                                  styles.swatchCircle,
                                  hex
                                    ? { backgroundColor: hex }
                                    : styles.swatchCircleNone,
                                  active && styles.swatchCircleActive,
                                ]}
                              >
                                {hex === null ? (
                                  <Ionicons
                                    name="ban-outline"
                                    size={16}
                                    color={active ? COLORS.accent : COLORS.labelSecondary}
                                  />
                                ) : active ? (
                                  <Ionicons
                                    name="checkmark"
                                    size={14}
                                    color={hex === '#FFFFFF' ? '#111827' : '#FFFFFF'}
                                  />
                                ) : null}
                              </Pressable>
                            );
                          })}
                        </View>
                      </View>

                      <View style={styles.compactToggleRow}>
                        <Pressable
                          onPress={() =>
                            onUpdateTextLayer(
                              selectedLayer.id,
                              { bold: !selectedLayer.bold },
                              true
                            )
                          }
                          style={[
                            styles.compactToggleBtn,
                            selectedLayer.bold && styles.compactToggleBtnActive,
                          ]}
                        >
                          <Text
                            style={[
                              styles.compactToggleText,
                              { fontWeight: '700' },
                              selectedLayer.bold && styles.compactToggleTextActive,
                            ]}
                          >
                            Đậm
                          </Text>
                        </Pressable>
                        <Pressable
                          onPress={() =>
                            onUpdateTextLayer(
                              selectedLayer.id,
                              { italic: !selectedLayer.italic },
                              true
                            )
                          }
                          style={[
                            styles.compactToggleBtn,
                            selectedLayer.italic && styles.compactToggleBtnActive,
                          ]}
                        >
                          <Text
                            style={[
                              styles.compactToggleText,
                              { fontStyle: 'italic' },
                              selectedLayer.italic && styles.compactToggleTextActive,
                            ]}
                          >
                            Nghiêng
                          </Text>
                        </Pressable>
                        <Pressable
                          onPress={() =>
                            onUpdateTextLayer(
                              selectedLayer.id,
                              { fade: !selectedLayer.fade },
                              true
                            )
                          }
                          style={[
                            styles.compactToggleBtn,
                            selectedLayer.fade && styles.compactToggleBtnActive,
                          ]}
                        >
                          <Text
                            style={[
                              styles.compactToggleText,
                              selectedLayer.fade && styles.compactToggleTextActive,
                            ]}
                          >
                            Mờ dần
                          </Text>
                        </Pressable>
                      </View>

                      <View>
                        <Text style={styles.panelLabel}>Căn nhanh vị trí dọc</Text>
                        <View style={styles.fitSegment}>
                          {(
                            [
                              { label: 'Trên', y: 0.16 },
                              { label: 'Giữa', y: 0.5 },
                              { label: 'Dưới', y: 0.82 },
                            ] as const
                          ).map((pos) => {
                            const active = Math.abs(selectedLayer.y - pos.y) < 0.04;
                            return (
                              <Pressable
                                key={pos.label}
                                onPress={() =>
                                  onUpdateTextLayer(
                                    selectedLayer.id,
                                    { y: pos.y },
                                    true
                                  )
                                }
                                style={[styles.fitBtn, active && styles.fitBtnActive]}
                              >
                                <Text
                                  style={[
                                    styles.fitText,
                                    active && styles.fitTextActive,
                                  ]}
                                >
                                  {pos.label}
                                </Text>
                              </Pressable>
                            );
                          })}
                        </View>
                        <Text style={styles.dragHint}>
                          Kéo trực tiếp chữ trên khung video để đặt đúng vị trí.
                        </Text>
                      </View>

                      <View>
                        <Text style={styles.panelLabel}>Thời gian hiển thị (giây)</Text>
                        <View style={styles.trimRow}>
                          <View style={styles.trimCol}>
                            <View style={styles.timeLabelRow}>
                              <Text style={styles.trimLabel}>Bắt đầu (s)</Text>
                              <Pressable
                                onPress={() => {
                                  const nowSec = Math.max(
                                    0,
                                    Number(currentTimeSec.toFixed(1))
                                  );
                                  setStartText(String(nowSec));
                                  const nextEnd =
                                    selectedLayer.endSec > nowSec
                                      ? selectedLayer.endSec
                                      : 0;
                                  onUpdateTextLayer(
                                    selectedLayer.id,
                                    { startSec: nowSec, endSec: nextEnd },
                                    true
                                  );
                                }}
                                hitSlop={6}
                              >
                                <Text style={styles.linkText}>Lấy giây hiện tại</Text>
                              </Pressable>
                            </View>
                            <TextInput
                              value={startText}
                              onChangeText={(v) => {
                                setStartText(v);
                                const trimmed = v.trim();
                                if (trimmed.endsWith('.') || trimmed.endsWith(',')) return;
                                const parsed = parseFloat(trimmed.replace(',', '.'));
                                const nextStart = Number.isFinite(parsed)
                                  ? Math.max(0, parsed)
                                  : 0;
                                const nextEnd =
                                  selectedLayer.endSec > nextStart
                                    ? selectedLayer.endSec
                                    : 0;
                                onUpdateTextLayer(
                                  selectedLayer.id,
                                  { startSec: nextStart, endSec: nextEnd },
                                  false
                                );
                              }}
                              onBlur={onCommitHistory}
                              keyboardType="decimal-pad"
                              placeholder="0"
                              placeholderTextColor={COLORS.labelTertiary}
                              style={styles.trimInput}
                            />
                          </View>

                          <View style={styles.trimCol}>
                            <View style={styles.timeLabelRow}>
                              <Text style={styles.trimLabel}>Kết thúc (0 = hết)</Text>
                              <Pressable
                                onPress={() => {
                                  const nowSec = Math.max(
                                    0,
                                    Number(currentTimeSec.toFixed(1))
                                  );
                                  const nextEnd =
                                    nowSec > selectedLayer.startSec ? nowSec : 0;
                                  setEndText(String(nextEnd));
                                  onUpdateTextLayer(
                                    selectedLayer.id,
                                    { endSec: nextEnd },
                                    true
                                  );
                                }}
                                hitSlop={6}
                              >
                                <Text style={styles.linkText}>Lấy giây hiện tại</Text>
                              </Pressable>
                            </View>
                            <TextInput
                              value={endText}
                              onChangeText={(v) => {
                                setEndText(v);
                                const trimmed = v.trim();
                                if (trimmed.endsWith('.') || trimmed.endsWith(',')) return;
                                const parsed = parseFloat(trimmed.replace(',', '.'));
                                const rawEnd = Number.isFinite(parsed)
                                  ? Math.max(0, parsed)
                                  : 0;
                                const nextEnd =
                                  rawEnd > selectedLayer.startSec ? rawEnd : 0;
                                onUpdateTextLayer(
                                  selectedLayer.id,
                                  { endSec: nextEnd },
                                  false
                                );
                              }}
                              onBlur={onCommitHistory}
                              keyboardType="decimal-pad"
                              placeholder="0"
                              placeholderTextColor={COLORS.labelTertiary}
                              style={styles.trimInput}
                            />
                          </View>
                        </View>
                      </View>

                      <View style={styles.adjustFooter}>
                        {renderTrueColorRow()}
                        <Pressable
                          onPress={() => onDeleteTextLayer(selectedLayer.id)}
                          style={({ pressed }) => [
                            styles.deleteLayerBtn,
                            pressed && { opacity: 0.78 },
                          ]}
                        >
                          <Ionicons
                            name="trash-outline"
                            size={17}
                            color={COLORS.dangerText}
                          />
                          <Text style={styles.deleteLayerText}>Xóa lớp chữ</Text>
                        </Pressable>
                      </View>
                    </View>
                  ) : null}
                </>
              )}
            </SoftGlassCard>
          ) : null}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  dock: {
    marginTop: 16,
  },
  modeSwitchWrap: {
    flexDirection: 'row',
    backgroundColor: 'rgba(12, 16, 26, 0.72)',
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.hairlineStrong,
    padding: 4,
    gap: 4,
    marginBottom: 10,
  },
  modeBtn: {
    flex: 1,
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    borderRadius: RADIUS.pill,
  },
  modeBtnActive: {
    backgroundColor: COLORS.accentSoft,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
  },
  modeText: {
    ...TYPE.subheadline,
    color: COLORS.labelSecondary,
    fontWeight: '600',
  },
  modeTextActive: {
    color: COLORS.label,
    fontWeight: '700',
  },
  modeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.accent,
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
    paddingHorizontal: 4,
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
    marginBottom: 10,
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
  trueColorRowBtn: {
    minHeight: TOUCH.minSize,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.accentSoft,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    marginTop: 12,
  },
  trueColorRowText: {
    ...TYPE.footnote,
    color: COLORS.label,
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
  ratioGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  ratioChip: {
    flexGrow: 1,
    flexBasis: '30%',
    minHeight: 54,
    borderRadius: RADIUS.control,
    backgroundColor: COLORS.glassPill,
    borderWidth: 1,
    borderColor: COLORS.hairline,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
    paddingVertical: 8,
    ...SQUIRCLE,
  },
  ratioChipActive: {
    backgroundColor: COLORS.accentSoft,
    borderColor: COLORS.accentBorder,
  },
  ratioChipLabel: {
    ...TYPE.subheadline,
    ...TYPE.mono,
    color: COLORS.labelSecondary,
    fontWeight: '700',
  },
  ratioChipLabelActive: {
    color: COLORS.label,
  },
  ratioChipHint: {
    ...TYPE.micro,
    color: COLORS.labelTertiary,
    marginTop: 2,
  },
  fitSegment: {
    flexDirection: 'row',
    backgroundColor: COLORS.glassPill,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.hairline,
    padding: 4,
    gap: 4,
  },
  fitBtn: {
    flex: 1,
    minHeight: 38,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fitBtnActive: {
    backgroundColor: COLORS.glassPillActive,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.24)',
  },
  fitText: {
    ...TYPE.footnote,
    color: COLORS.labelSecondary,
    fontWeight: '600',
  },
  fitTextActive: {
    color: COLORS.label,
    fontWeight: '700',
  },
  speedPresetRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 8,
  },
  speedChip: {
    flexGrow: 1,
    flexBasis: '14%',
    minHeight: 40,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.glassPill,
    borderWidth: 1,
    borderColor: COLORS.hairline,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  speedChipActive: {
    backgroundColor: COLORS.accentSoft,
    borderColor: COLORS.accentBorder,
  },
  speedChipText: {
    ...TYPE.footnote,
    ...TYPE.mono,
    color: COLORS.labelSecondary,
    fontWeight: '600',
  },
  speedChipTextActive: {
    color: COLORS.label,
    fontWeight: '700',
  },
  speedHint: {
    ...TYPE.caption,
    color: COLORS.labelTertiary,
    marginTop: 8,
    marginLeft: 4,
    lineHeight: 17,
  },
  filterStrip: {
    gap: 10,
    paddingBottom: 4,
  },
  filterCard: {
    width: 78,
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 6,
    borderRadius: RADIUS.control,
    backgroundColor: COLORS.glassPill,
    borderWidth: 1,
    borderColor: COLORS.hairline,
    ...SQUIRCLE,
  },
  filterCardActive: {
    backgroundColor: COLORS.accentSoft,
    borderColor: COLORS.accentBorder,
  },
  filterSwatch: {
    width: 42,
    height: 42,
    borderRadius: 21,
    marginBottom: 6,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.28)',
  },
  filterLabel: {
    ...TYPE.micro,
    color: COLORS.labelSecondary,
    fontWeight: '600',
  },
  filterLabelActive: {
    color: COLORS.label,
    fontWeight: '700',
  },
  adjustFooter: {
    gap: 10,
    marginTop: 10,
  },
  addTextBtn: {
    minHeight: 34,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingHorizontal: 12,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.accentSoft,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
  },
  addTextBtnLabel: {
    ...TYPE.caption,
    color: COLORS.accent,
    fontWeight: '700',
  },
  emptyTextState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 20,
    paddingHorizontal: 16,
    gap: 6,
    borderRadius: RADIUS.control,
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.hairline,
    marginTop: 10,
    ...SQUIRCLE,
  },
  emptyTextTitle: {
    ...TYPE.subheadline,
    color: COLORS.label,
    fontWeight: '600',
  },
  emptyTextSub: {
    ...TYPE.caption,
    color: COLORS.labelTertiary,
    textAlign: 'center',
    lineHeight: 18,
  },
  layerChipStrip: {
    gap: 8,
    paddingTop: 10,
    paddingBottom: 2,
  },
  layerChip: {
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.glassPill,
    borderWidth: 1,
    borderColor: COLORS.hairline,
    alignItems: 'center',
    justifyContent: 'center',
    maxWidth: 170,
  },
  layerChipActive: {
    backgroundColor: COLORS.accentSoft,
    borderColor: COLORS.accentBorder,
  },
  layerChipText: {
    ...TYPE.caption,
    color: COLORS.labelSecondary,
    fontWeight: '600',
  },
  layerChipTextActive: {
    color: COLORS.label,
    fontWeight: '700',
  },
  textOverlayInput: {
    ...TYPE.callout,
    minHeight: 72,
    maxHeight: 132,
    textAlignVertical: 'top',
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: RADIUS.control,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.hairlineStrong,
    paddingHorizontal: 14,
    paddingVertical: 10,
    color: COLORS.label,
    ...SQUIRCLE,
  },
  textStyleStrip: {
    gap: 8,
    paddingBottom: 2,
  },
  textStyleChip: {
    width: 78,
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: RADIUS.control,
    backgroundColor: COLORS.glassPill,
    borderWidth: 1,
    borderColor: COLORS.hairline,
    gap: 5,
    ...SQUIRCLE,
  },
  textStyleChipActive: {
    backgroundColor: COLORS.accentSoft,
    borderColor: COLORS.accentBorder,
  },
  textStylePreviewBox: {
    width: 46,
    height: 30,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.24)',
  },
  textStyleChipLabel: {
    ...TYPE.micro,
    color: COLORS.labelSecondary,
    fontWeight: '600',
  },
  textStyleChipLabelActive: {
    color: COLORS.label,
    fontWeight: '700',
  },
  swatchSection: {
    gap: 2,
  },
  swatchRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  swatchCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.28)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatchCircleNone: {
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
  },
  swatchCircleActive: {
    borderColor: COLORS.accent,
    borderWidth: 2.5,
  },
  compactToggleRow: {
    flexDirection: 'row',
    gap: 8,
  },
  compactToggleBtn: {
    flex: 1,
    minHeight: 40,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.glassPill,
    borderWidth: 1,
    borderColor: COLORS.hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compactToggleBtnActive: {
    backgroundColor: COLORS.accentSoft,
    borderColor: COLORS.accentBorder,
  },
  compactToggleText: {
    ...TYPE.footnote,
    color: COLORS.labelSecondary,
    fontWeight: '600',
  },
  compactToggleTextActive: {
    color: COLORS.label,
    fontWeight: '700',
  },
  dragHint: {
    ...TYPE.micro,
    color: COLORS.labelTertiary,
    marginTop: 6,
    marginLeft: 4,
  },
  timeLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
  },
  deleteLayerBtn: {
    minHeight: TOUCH.minSize,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.recordRedSoft,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 69, 58, 0.35)',
  },
  deleteLayerText: {
    ...TYPE.footnote,
    color: COLORS.dangerText,
    fontWeight: '600',
  },
});
