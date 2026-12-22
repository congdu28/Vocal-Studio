import React, { useMemo, useRef, useState } from 'react';
import {
  LayoutChangeEvent,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADIUS, SQUIRCLE, TOUCH, TYPE } from '../constants/theme';
import { SelectedMedia } from '../types/studio';
import { formatSeconds } from '../utils/format';

interface WaveformViewProps {
  media: SelectedMedia | null;
  peaks: number[] | null;
  durationSec: number;
  /** Tiến độ phát 0..1 khi đang nghe thử */
  playProgress: number;
  /** Thời gian hiện tại (giây) */
  currentTimeSec: number;
  /** Vị trí bắt đầu đoạn preview 15s (giây) */
  previewStartSec: number;
  hasPreview: boolean;
  previewDirty: boolean;
  previewMode: 'before' | 'after';
  isPlaying: boolean;
  onSwitchPreviewMode: (mode: 'before' | 'after') => void;
  onScrubRatio: (ratio: number) => void;
  onPickMedia: () => void;
  onPickVideo: () => void;
  onGoRecord: () => void;
  onClearMedia: () => void;
}

const BAR_COUNT = 72;

function buildPlaceholderPeaks(seed = 1): number[] {
  const arr: number[] = [];
  for (let i = 0; i < BAR_COUNT; i++) {
    const t = i / BAR_COUNT;
    const envelope = Math.sin(t * Math.PI) * 0.65 + 0.35;
    const wave =
      Math.abs(Math.sin(i * 0.43 + seed)) * 0.45 +
      Math.abs(Math.cos(i * 0.91 + seed * 0.5)) * 0.35 +
      0.16;
    arr.push(Math.max(0.1, Math.min(0.95, Number((wave * envelope).toFixed(3)))));
  }
  return arr;
}

export function WaveformView({
  media,
  peaks,
  durationSec,
  playProgress,
  currentTimeSec,
  previewStartSec,
  hasPreview,
  previewDirty,
  previewMode,
  isPlaying,
  onSwitchPreviewMode,
  onScrubRatio,
  onPickMedia,
  onPickVideo,
  onGoRecord,
  onClearMedia,
}: WaveformViewProps) {
  const [stageWidth, setStageWidth] = useState(0);
  const stageWidthRef = useRef(0);
  const onScrubRef = useRef(onScrubRatio);
  onScrubRef.current = onScrubRatio;

  const displayPeaks = useMemo(() => {
    if (Array.isArray(peaks) && peaks.length >= 24) return peaks;
    const seed = media ? media.name.length * 0.7 : 2.1;
    return buildPlaceholderPeaks(seed);
  }, [peaks, media?.name]);

  const activeRatio = hasPreview
    ? Math.max(0, Math.min(1, playProgress))
    : durationSec > 0
      ? Math.max(0, Math.min(1, previewStartSec / Math.max(1, durationSec)))
      : 0;

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (evt) => {
        const w = stageWidthRef.current;
        if (w <= 0) return;
        const r = Math.max(0, Math.min(1, evt.nativeEvent.locationX / w));
        onScrubRef.current(r);
      },
      onPanResponderMove: (evt) => {
        const w = stageWidthRef.current;
        if (w <= 0) return;
        const r = Math.max(0, Math.min(1, evt.nativeEvent.locationX / w));
        onScrubRef.current(r);
      },
    })
  ).current;

  const handleLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    stageWidthRef.current = w;
    setStageWidth(w);
  };

  if (!media) {
    return (
      <View style={styles.stage}>
        <View style={styles.emptyWaveBg} pointerEvents="none">
          {displayPeaks.map((h, i) => (
            <View
              key={i}
              style={[
                styles.emptyBar,
                { height: `${Math.round(h * 72)}%` },
              ]}
            />
          ))}
        </View>

        <View style={styles.emptyOverlay}>
          <Text style={styles.emptyTitle}>Sẵn sàng tối ưu giọng hát</Text>
          <Text style={styles.emptySub}>
            Nhận mọi định dạng nhạc & video (MP4, MKV, MOV, AVI, MP3, FLAC, OGG, M4A, WAV...)
          </Text>

          <View style={styles.emptyActions}>
            <Pressable
              onPress={onPickMedia}
              style={({ pressed }) => [
                styles.emptyPrimaryBtn,
                pressed && { opacity: 0.85 },
              ]}
            >
              <Ionicons name="folder-open-outline" size={20} color="#FFFFFF" />
              <Text style={styles.emptyPrimaryText}>Chọn mọi file</Text>
            </Pressable>

            <Pressable
              onPress={onPickVideo}
              style={({ pressed }) => [
                styles.emptySecondaryBtn,
                pressed && { opacity: 0.85 },
              ]}
            >
              <Ionicons name="images-outline" size={20} color={COLORS.label} />
              <Text style={styles.emptySecondaryText}>Thư viện</Text>
            </Pressable>

            <Pressable
              onPress={onGoRecord}
              style={({ pressed }) => [
                styles.emptySecondaryBtn,
                pressed && { opacity: 0.85 },
              ]}
            >
              <Ionicons name="mic-outline" size={20} color={COLORS.recordRed} />
              <Text style={styles.emptySecondaryText}>Thu Âm</Text>
            </Pressable>
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.stage}>
      {/* Top Info Row */}
      <View style={styles.topRow}>
        <View style={styles.fileBadge}>
          <Ionicons
            name={media.isVideo ? 'videocam-outline' : 'musical-note-outline'}
            size={16}
            color={COLORS.accent}
          />
          <Text style={styles.fileName} numberOfLines={1}>
            {media.name}
          </Text>
          {hasPreview && previewDirty ? (
            <View style={styles.dirtyPill}>
              <Text style={styles.dirtyText}>Đã đổi</Text>
            </View>
          ) : null}
        </View>

        <Pressable
          onPress={onClearMedia}
          accessibilityLabel="Xóa file đang chọn"
          style={({ pressed }) => [styles.iconBtn44, pressed && { opacity: 0.7 }]}
        >
          <Ionicons name="close-circle-outline" size={22} color={COLORS.labelSecondary} />
        </Pressable>
      </View>

      {/* Interactive Hero Waveform */}
      <View
        style={styles.waveTouchArea}
        onLayout={handleLayout}
        {...panResponder.panHandlers}
      >
        <View style={styles.barsRow} pointerEvents="none">
          {displayPeaks.map((amp, idx) => {
            const barRatio = idx / Math.max(1, displayPeaks.length - 1);
            const isActive = barRatio <= activeRatio;
            const barColor = !hasPreview
              ? isActive
                ? COLORS.accent
                : COLORS.waveInactive
              : previewMode === 'after'
                ? isActive
                  ? COLORS.accent
                  : COLORS.waveInactive
                : isActive
                  ? COLORS.labelSecondary
                  : '#3A3A3C';
            return (
              <View
                key={idx}
                style={[
                  styles.bar,
                  {
                    height: `${Math.max(10, Math.round(amp * 94))}%`,
                    backgroundColor: barColor,
                  },
                ]}
              />
            );
          })}
        </View>

        {/* Playhead line */}
        {stageWidth > 0 ? (
          <View
            pointerEvents="none"
            style={[
              styles.playhead,
              {
                left: Math.max(1, Math.min(stageWidth - 3, activeRatio * stageWidth - 1)),
                backgroundColor:
                  hasPreview && previewMode === 'before'
                    ? COLORS.label
                    : COLORS.accent,
              },
            ]}
          />
        ) : null}
      </View>

      {/* Monospace Timecodes + Before/After Toggle */}
      <View style={styles.bottomRow}>
        <Text style={styles.timeMono}>
          {hasPreview ? formatSeconds(currentTimeSec) : formatSeconds(previewStartSec)}
        </Text>

        {hasPreview ? (
          <View style={styles.abTrack}>
            <Pressable
              onPress={() => onSwitchPreviewMode('before')}
              style={[
                styles.abBtn,
                previewMode === 'before' && styles.abBtnBeforeActive,
              ]}
            >
              <Text
                style={[
                  styles.abText,
                  previewMode === 'before' && styles.abTextActive,
                ]}
              >
                Gốc
              </Text>
            </Pressable>
            <Pressable
              onPress={() => onSwitchPreviewMode('after')}
              style={[
                styles.abBtn,
                previewMode === 'after' && styles.abBtnAfterActive,
              ]}
            >
              <Text
                style={[
                  styles.abText,
                  previewMode === 'after' && styles.abTextActive,
                ]}
              >
                Studio
              </Text>
            </Pressable>
          </View>
        ) : (
          <Text style={styles.scrubHint}>
            {isPlaying ? 'Đang phát' : 'Kéo trên sóng âm để chọn đoạn nghe thử'}
          </Text>
        )}

        <Text style={styles.timeMono}>
          {durationSec > 0 ? formatSeconds(durationSec) : '--:--'}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stage: {
    backgroundColor: COLORS.stage,
    borderRadius: RADIUS.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.hairline,
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 14,
    minHeight: 224,
    justifyContent: 'space-between',
    overflow: 'hidden',
    position: 'relative',
    ...SQUIRCLE,
  },
  emptyWaveBg: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    opacity: 0.22,
  },
  emptyBar: {
    width: 2.5,
    borderRadius: 2,
    backgroundColor: COLORS.labelSecondary,
  },
  emptyOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 20,
    paddingHorizontal: 8,
  },
  emptyTitle: {
    ...TYPE.headline,
    color: COLORS.label,
    textAlign: 'center',
    marginBottom: 6,
  },
  emptySub: {
    ...TYPE.subheadline,
    color: COLORS.labelSecondary,
    textAlign: 'center',
    marginBottom: 20,
  },
  emptyActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: TOUCH.gap,
  },
  emptyPrimaryBtn: {
    minHeight: TOUCH.minSize,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 18,
    borderRadius: RADIUS.control,
    backgroundColor: COLORS.accentFill,
    ...SQUIRCLE,
  },
  emptyPrimaryText: {
    ...TYPE.subheadline,
    color: '#FFFFFF',
    fontWeight: '600',
  },
  emptySecondaryBtn: {
    minHeight: TOUCH.minSize,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 18,
    borderRadius: RADIUS.control,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.hairlineStrong,
    ...SQUIRCLE,
  },
  emptySecondaryText: {
    ...TYPE.subheadline,
    color: COLORS.label,
    fontWeight: '600',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 6,
  },
  fileBadge: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  fileName: {
    ...TYPE.subheadline,
    color: COLORS.label,
    fontWeight: '600',
    flexShrink: 1,
  },
  dirtyPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: COLORS.accentSoft,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.accentBorder,
    ...SQUIRCLE,
  },
  dirtyText: {
    ...TYPE.micro,
    color: COLORS.accent,
  },
  iconBtn44: {
    width: TOUCH.minSize,
    height: TOUCH.minSize,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: RADIUS.control,
  },
  waveTouchArea: {
    height: 112,
    justifyContent: 'center',
    position: 'relative',
    marginVertical: 4,
  },
  barsRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 2,
  },
  bar: {
    flex: 1,
    maxWidth: 3.5,
    minWidth: 1.5,
    borderRadius: 2,
  },
  playhead: {
    position: 'absolute',
    top: 2,
    bottom: 2,
    width: 2.5,
    borderRadius: 2,
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginTop: 6,
    minHeight: 44,
  },
  timeMono: {
    ...TYPE.caption,
    ...TYPE.mono,
    color: COLORS.labelSecondary,
    minWidth: 44,
  },
  scrubHint: {
    ...TYPE.caption,
    color: COLORS.labelTertiary,
    flex: 1,
    textAlign: 'center',
  },
  abTrack: {
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.control,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.hairline,
    padding: 3,
    gap: 4,
    ...SQUIRCLE,
  },
  abBtn: {
    minWidth: 68,
    minHeight: 38,
    paddingHorizontal: 14,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    ...SQUIRCLE,
  },
  abBtnBeforeActive: {
    backgroundColor: COLORS.surfaceElevated,
  },
  abBtnAfterActive: {
    backgroundColor: COLORS.accentFill,
  },
  abText: {
    ...TYPE.footnote,
    color: COLORS.labelSecondary,
    fontWeight: '600',
  },
  abTextActive: {
    color: '#FFFFFF',
  },
});
