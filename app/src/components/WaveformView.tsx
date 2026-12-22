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
  /** Khoảng cắt (giây). trimEndSec === 0 nghĩa là đến cuối file. */
  trimStartSec: number;
  trimEndSec: number;
  hasPreview: boolean;
  previewDirty: boolean;
  previewMode: 'before' | 'after';
  isPlaying: boolean;
  onSwitchPreviewMode: (mode: 'before' | 'after') => void;
  onScrubRatio: (ratio: number) => void;
  onChangeTrim: (startSec: number, endSec: number) => void;
  onCommitTrim: () => void;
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
  trimStartSec,
  trimEndSec,
  hasPreview,
  previewDirty,
  previewMode,
  isPlaying,
  onSwitchPreviewMode,
  onScrubRatio,
  onChangeTrim,
  onCommitTrim,
  onPickMedia,
  onPickVideo,
  onGoRecord,
  onClearMedia,
}: WaveformViewProps) {
  const [stageWidth, setStageWidth] = useState(0);
  const [trimMode, setTrimMode] = useState(false);

  const stageWidthRef = useRef(0);
  const trimModeRef = useRef(false);
  trimModeRef.current = trimMode;

  const durationRef = useRef(durationSec);
  durationRef.current = durationSec;

  const effectiveTrimEnd =
    durationSec > 0 && trimEndSec > trimStartSec && trimEndSec < durationSec
      ? trimEndSec
      : durationSec;
  const hasTrim =
    durationSec > 0 &&
    (trimStartSec > 0.05 || (trimEndSec > trimStartSec && trimEndSec < durationSec - 0.05));

  const trimStartRatio = durationSec > 0 ? Math.max(0, Math.min(1, trimStartSec / durationSec)) : 0;
  const trimEndRatio =
    durationSec > 0 ? Math.max(trimStartRatio, Math.min(1, effectiveTrimEnd / durationSec)) : 1;

  const trimStateRef = useRef({ startSec: trimStartSec, endSec: effectiveTrimEnd, endRaw: trimEndSec });
  trimStateRef.current = { startSec: trimStartSec, endSec: effectiveTrimEnd, endRaw: trimEndSec };

  const activeHandleRef = useRef<'start' | 'end' | null>(null);
  const onScrubRef = useRef(onScrubRatio);
  onScrubRef.current = onScrubRatio;
  const onChangeTrimRef = useRef(onChangeTrim);
  onChangeTrimRef.current = onChangeTrim;
  const onCommitTrimRef = useRef(onCommitTrim);
  onCommitTrimRef.current = onCommitTrim;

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
      onPanResponderTerminationRequest: () => !trimModeRef.current,
      onPanResponderGrant: (evt) => {
        const w = stageWidthRef.current;
        if (w <= 0) return;
        const r = Math.max(0, Math.min(1, evt.nativeEvent.locationX / w));
        const dur = durationRef.current;

        if (trimModeRef.current && dur > 1.5) {
          const cur = trimStateRef.current;
          const startR = Math.max(0, Math.min(1, cur.startSec / dur));
          const endR = Math.max(startR, Math.min(1, cur.endSec / dur));
          const handle: 'start' | 'end' =
            Math.abs(r - startR) <= Math.abs(r - endR) ? 'start' : 'end';
          activeHandleRef.current = handle;

          const minGap = Math.min(1, dur * 0.1);
          const tappedSec = Number((r * dur).toFixed(1));
          if (handle === 'start') {
            const nextStart = Math.max(0, Math.min(cur.endSec - minGap, tappedSec));
            onChangeTrimRef.current(Number(nextStart.toFixed(1)), cur.endRaw);
          } else {
            const nextEnd = Math.min(dur, Math.max(cur.startSec + minGap, tappedSec));
            const endOut = nextEnd >= dur - 0.15 ? 0 : Number(nextEnd.toFixed(1));
            onChangeTrimRef.current(cur.startSec, endOut);
          }
          return;
        }

        activeHandleRef.current = null;
        onScrubRef.current(r);
      },
      onPanResponderMove: (evt) => {
        const w = stageWidthRef.current;
        if (w <= 0) return;
        const r = Math.max(0, Math.min(1, evt.nativeEvent.locationX / w));
        const dur = durationRef.current;

        if (trimModeRef.current && dur > 1.5 && activeHandleRef.current) {
          const cur = trimStateRef.current;
          const minGap = Math.min(1, dur * 0.1);
          const sec = Number((r * dur).toFixed(1));
          if (activeHandleRef.current === 'start') {
            const nextStart = Math.max(0, Math.min(cur.endSec - minGap, sec));
            onChangeTrimRef.current(Number(nextStart.toFixed(1)), cur.endRaw);
          } else {
            const nextEnd = Math.min(dur, Math.max(cur.startSec + minGap, sec));
            const endOut = nextEnd >= dur - 0.15 ? 0 : Number(nextEnd.toFixed(1));
            onChangeTrimRef.current(cur.startSec, endOut);
          }
          return;
        }

        onScrubRef.current(r);
      },
      onPanResponderRelease: () => {
        if (trimModeRef.current && activeHandleRef.current) {
          onCommitTrimRef.current();
        }
        activeHandleRef.current = null;
      },
      onPanResponderTerminate: () => {
        activeHandleRef.current = null;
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

  const keptDuration = Math.max(0, effectiveTrimEnd - trimStartSec);
  const leftHandleX = stageWidth * trimStartRatio;
  const rightHandleX = stageWidth * trimEndRatio;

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

        <View style={styles.topActions}>
          {durationSec > 1.5 ? (
            <Pressable
              onPress={() => setTrimMode((prev) => !prev)}
              accessibilityLabel={trimMode ? 'Tắt chế độ cắt đoạn' : 'Bật cắt đoạn trên sóng âm'}
              style={({ pressed }) => [
                styles.trimToggleBtn,
                (trimMode || hasTrim) && styles.trimToggleBtnActive,
                pressed && { opacity: 0.78 },
              ]}
            >
              <Ionicons
                name="cut-outline"
                size={16}
                color={trimMode || hasTrim ? COLORS.accent : COLORS.labelSecondary}
              />
              <Text
                style={[
                  styles.trimToggleText,
                  (trimMode || hasTrim) && styles.trimToggleTextActive,
                ]}
              >
                {trimMode ? 'Xong' : hasTrim ? 'Đã cắt' : 'Cắt'}
              </Text>
            </Pressable>
          ) : null}

          <Pressable
            onPress={() => {
              setTrimMode(false);
              onClearMedia();
            }}
            accessibilityLabel="Xóa file đang chọn"
            style={({ pressed }) => [styles.iconBtn44, pressed && { opacity: 0.7 }]}
          >
            <Ionicons name="close-circle-outline" size={22} color={COLORS.labelSecondary} />
          </Pressable>
        </View>
      </View>

      {/* Interactive Hero Waveform + Visual Trim Overlay */}
      <View
        style={styles.waveTouchArea}
        onLayout={handleLayout}
        {...panResponder.panHandlers}
      >
        <View style={styles.barsRow} pointerEvents="none">
          {displayPeaks.map((amp, idx) => {
            const barRatio = idx / Math.max(1, displayPeaks.length - 1);
            const inTrimRange = !hasTrim || (barRatio >= trimStartRatio && barRatio <= trimEndRatio);
            const isActive = barRatio <= activeRatio;
            const barColor = !inTrimRange
              ? '#242428'
              : !hasPreview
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

        {/* Excluded dim overlays when trimmed or in trim mode */}
        {stageWidth > 0 && (trimMode || hasTrim) ? (
          <>
            {trimStartRatio > 0.005 ? (
              <View
                pointerEvents="none"
                style={[styles.trimDim, { left: 0, width: leftHandleX }]}
              />
            ) : null}
            {trimEndRatio < 0.995 ? (
              <View
                pointerEvents="none"
                style={[styles.trimDim, { left: rightHandleX, right: 0 }]}
              />
            ) : null}
            {trimMode ? (
              <View
                pointerEvents="none"
                style={[
                  styles.trimFrame,
                  {
                    left: Math.max(0, leftHandleX),
                    width: Math.max(6, rightHandleX - leftHandleX),
                  },
                ]}
              />
            ) : null}
          </>
        ) : null}

        {/* Left & Right Draggable Trim Handles */}
        {stageWidth > 0 && trimMode ? (
          <>
            <View
              pointerEvents="none"
              style={[
                styles.trimHandle,
                { left: Math.max(-4, Math.min(stageWidth - 10, leftHandleX - 5)) },
              ]}
            >
              <View style={styles.trimHandleGrip} />
            </View>
            <View
              pointerEvents="none"
              style={[
                styles.trimHandle,
                { left: Math.max(0, Math.min(stageWidth - 6, rightHandleX - 5)) },
              ]}
            >
              <View style={styles.trimHandleGrip} />
            </View>
          </>
        ) : null}

        {/* Playhead line (hidden during trim drag mode) */}
        {stageWidth > 0 && !trimMode ? (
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

      {/* Bottom Row: Timecodes & Trim Controls or A/B Toggle */}
      {trimMode ? (
        <View style={styles.bottomRow}>
          <View style={styles.trimInfoRow}>
            <Text style={styles.trimInfoMono}>
              {`${formatSeconds(trimStartSec)} – ${formatSeconds(effectiveTrimEnd)}`}
            </Text>
            <Text style={styles.trimKeptMono}>
              {`Giữ ${formatSeconds(keptDuration)}`}
            </Text>
          </View>
          {hasTrim ? (
            <Pressable
              onPress={() => {
                onChangeTrim(0, 0);
                onCommitTrim();
              }}
              style={({ pressed }) => [styles.resetTrimBtn, pressed && { opacity: 0.75 }]}
            >
              <Text style={styles.resetTrimText}>Xóa cắt</Text>
            </Pressable>
          ) : (
            <Text style={styles.scrubHint}>Kéo 2 thanh xanh để cắt</Text>
          )}
        </View>
      ) : (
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
            <Text style={styles.scrubHint} numberOfLines={1}>
              {hasTrim
                ? `Đoạn cắt: ${formatSeconds(trimStartSec)} – ${formatSeconds(effectiveTrimEnd)}`
                : isPlaying
                  ? 'Đang phát'
                  : 'Kéo trên sóng âm để chọn đoạn nghe thử'}
            </Text>
          )}

          <Text style={styles.timeMono}>
            {durationSec > 0 ? formatSeconds(durationSec) : '--:--'}
          </Text>
        </View>
      )}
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
    gap: 8,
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
  topActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  trimToggleBtn: {
    minHeight: TOUCH.minSize,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 10,
    borderRadius: RADIUS.control,
    backgroundColor: COLORS.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.hairline,
    ...SQUIRCLE,
  },
  trimToggleBtnActive: {
    backgroundColor: COLORS.accentSoft,
    borderColor: COLORS.accentBorder,
  },
  trimToggleText: {
    ...TYPE.caption,
    color: COLORS.labelSecondary,
    fontWeight: '600',
  },
  trimToggleTextActive: {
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
    height: 116,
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
  trimDim: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.56)',
  },
  trimFrame: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    borderTopWidth: 2,
    borderBottomWidth: 2,
    borderColor: COLORS.accent,
  },
  trimHandle: {
    position: 'absolute',
    top: -2,
    bottom: -2,
    width: 10,
    borderRadius: 5,
    backgroundColor: COLORS.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trimHandleGrip: {
    width: 2,
    height: 22,
    borderRadius: 1,
    backgroundColor: '#FFFFFF',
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
  trimInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  trimInfoMono: {
    ...TYPE.caption,
    ...TYPE.mono,
    color: COLORS.label,
    fontWeight: '600',
  },
  trimKeptMono: {
    ...TYPE.caption,
    ...TYPE.mono,
    color: COLORS.accent,
    fontWeight: '700',
  },
  resetTrimBtn: {
    minHeight: TOUCH.minSize,
    justifyContent: 'center',
    paddingHorizontal: 12,
    borderRadius: RADIUS.control,
    backgroundColor: COLORS.recordRedSoft,
    ...SQUIRCLE,
  },
  resetTrimText: {
    ...TYPE.caption,
    color: '#FFB4AE',
    fontWeight: '600',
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
