import React from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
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

export type SheetSection = 'eq' | 'space' | 'beat';

interface StudioBottomSheetProps {
  visible: boolean;
  section: SheetSection;
  params: StudioParams;
  beat: SelectedMedia | null;
  trimStartText: string;
  trimEndText: string;
  aiCapabilities?: AiCapabilities;
  onChangeSection: (s: SheetSection) => void;
  onUpdateParam: <K extends keyof StudioParams>(key: K, val: StudioParams[K], commit?: boolean) => void;
  onCommitHistory: () => void;
  onSelectBeat: (beat: SelectedMedia | null) => void;
  onTrimStartChange: (v: string) => void;
  onTrimEndChange: (v: string) => void;
  onClose: () => void;
}

function formatDbFrom100(val: number, maxDb: number): string {
  const db = (val / 100) * maxDb;
  const sign = db > 0.05 ? '+' : '';
  return `${sign}${db.toFixed(1)} dB`;
}

export function StudioBottomSheet({
  visible,
  section,
  params,
  beat,
  trimStartText,
  trimEndText,
  aiCapabilities,
  onChangeSection,
  onUpdateParam,
  onCommitHistory,
  onSelectBeat,
  onTrimStartChange,
  onTrimEndChange,
  onClose,
}: StudioBottomSheetProps) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={styles.dismissArea} onPress={onClose} />

        <GlassSurface strong intensity={85} style={styles.sheet}>
          {/* Grabber handle */}
          <View style={styles.grabberWrap}>
            <View style={styles.grabber} />
          </View>

          {/* Header */}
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

          {/* Segmented Control */}
          <View style={styles.segmented}>
            {(
              [
                { id: 'eq', label: 'EQ & Sạch' },
                { id: 'space', label: 'Không gian' },
                { id: 'beat', label: 'Beat & Cắt' },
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
            {section === 'eq' ? (
              <View style={styles.groupCard}>
                <StudioSlider
                  label="Khử ồn nền (Denoise)"
                  hint="Giảm tiếng quạt, điều hòa, xì phòng ngủ"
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
                  hint="Giảm âm dội phòng kín & đuôi vang giữa câu"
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

                <View style={styles.switchRow}>
                  <View style={styles.switchMeta}>
                    <Text style={styles.switchLabel}>De-esser (giảm chói s/x)</Text>
                    <Text style={styles.switchHint}>Làm mượt âm cao 6.8 kHz</Text>
                  </View>
                  <Switch
                    value={params.deess}
                    onValueChange={(v) => onUpdateParam('deess', v, true)}
                    trackColor={{ false: '#3A3A3C', true: COLORS.accentFill }}
                    thumbColor="#FFFFFF"
                  />
                </View>

                <View style={styles.switchRow}>
                  <View style={styles.switchMeta}>
                    <Text style={styles.switchLabel}>De-clip / De-click</Text>
                    <Text style={styles.switchHint}>Phục hồi tiếng rè, vỡ mic khi hát cao</Text>
                  </View>
                  <Switch
                    value={params.declip}
                    onValueChange={(v) => onUpdateParam('declip', v, true)}
                    trackColor={{ false: '#3A3A3C', true: COLORS.accentFill }}
                    thumbColor="#FFFFFF"
                  />
                </View>

                {!beat ? (
                  <View style={[styles.switchRow, { borderBottomWidth: 0 }]}>
                    <View style={styles.switchMeta}>
                      <Text style={styles.switchLabel}>Tách giọng chung loa</Text>
                      <Text style={styles.switchHint}>
                        {aiCapabilities?.vocalSeparation === 'demucs'
                          ? 'Dùng AI Demucs tách giọng trước khi chỉnh'
                          : 'Dùng Smart DSP tách giọng giữa & nhạc nền'}
                      </Text>
                    </View>
                    <Switch
                      value={params.isolateVocal}
                      onValueChange={(v) => onUpdateParam('isolateVocal', v, true)}
                      trackColor={{ false: '#3A3A3C', true: COLORS.accentFill }}
                      thumbColor="#FFFFFF"
                    />
                  </View>
                ) : null}
              </View>
            ) : null}

            {section === 'space' ? (
              <View style={styles.groupCard}>
                <StudioSlider
                  label="Studio Reverb"
                  hint="Độ vang phòng thu tự nhiên"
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

                <View style={[styles.switchRow, { borderBottomWidth: 0 }]}>
                  <View style={styles.switchMeta}>
                    <Text style={styles.switchLabel}>Chuẩn âm lượng -14 LUFS</Text>
                    <Text style={styles.switchHint}>
                      Tối ưu đăng TikTok, Reels, YouTube
                    </Text>
                  </View>
                  <Switch
                    value={params.loudnorm}
                    onValueChange={(v) => onUpdateParam('loudnorm', v, true)}
                    trackColor={{ false: '#3A3A3C', true: COLORS.accentFill }}
                    thumbColor="#FFFFFF"
                  />
                </View>
              </View>
            ) : null}

            {section === 'beat' ? (
              <View>
                <MediaPickerCard
                  title="Beat Karaoke (tuỳ chọn)"
                  subtitle="Dùng khi thu riêng giọng với tai nghe."
                  media={beat}
                  acceptMode="audio-only"
                  onSelect={(m) => onSelectBeat(m)}
                  onClear={() => onSelectBeat(null)}
                />

                {beat ? (
                  <View style={[styles.groupCard, { marginBottom: 14 }]}>
                    <StudioSlider
                      label="Căn trễ giọng (Sync)"
                      hint="Chỉnh độ trễ giữa giọng hát và beat"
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
                      <Text style={styles.trimLabel}>Kết thúc (0 = hết bài)</Text>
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
    maxHeight: '82%',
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
    marginBottom: 12,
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
    gap: 6,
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
    ...TYPE.footnote,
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
    paddingBottom: 16,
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
    marginVertical: 8,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 54,
    paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.hairline,
    gap: 12,
  },
  switchMeta: {
    flex: 1,
  },
  switchLabel: {
    ...TYPE.subheadline,
    color: COLORS.label,
    fontWeight: '500',
  },
  switchHint: {
    ...TYPE.caption,
    color: COLORS.labelTertiary,
    marginTop: 2,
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
});
