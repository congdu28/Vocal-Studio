import React, { useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  LayoutChangeEvent,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADIUS, SQUIRCLE, TOUCH, TYPE } from '../constants/theme';
import { RealtimeMonitorMode } from '../audio/realtimeDspSource';
import { formatSeconds } from '../utils/format';

interface WaveformViewProps {
  mediaName: string;
  peaks: number[] | null;
  durationSec: number;
  currentTimeSec: number;
  trimStartSec: number;
  trimEndSec: number;
  isPlaying: boolean;
  isReady: boolean;
  preparing: boolean;
  monitorMode: RealtimeMonitorMode;
  onTogglePlay: () => void;
  onSkipBy: (deltaSec: number) => void;
  onSeekSec: (sec: number) => void;
  onChangeTrim: (startSec: number, endSec: number) => void;
  onCommitTrim: () => void;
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

/**
 * Full-length interactive Timeline + Pro Transport (-5s | Play/Pause | +5s) + Visual Trim Handles.
 * Scrubbing seeks both the full video player and realtime audio engine instantly.
 */
export function WaveformView({
  mediaName,
  peaks,
  durationSec,
  currentTimeSec,
  trimStartSec,
  trimEndSec,
  isPlaying,
  isReady,
  preparing,
  monitorMode,
  onTogglePlay,
  onSkipBy,
  onSeekSec,
  onChangeTrim,
  onCommitTrim,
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
  const playRatio =
    durationSec > 0 ? Math.max(0, Math.min(1, currentTimeSec / durationSec)) : 0;

  const trimStateRef = useRef({ startSec: trimStartSec, endSec: effectiveTrimEnd, endRaw: trimEndSec });
  trimStateRef.current = { startSec: trimStartSec, endSec: effectiveTrimEnd, endRaw: trimEndSec };

  const activeHandleRef = useRef<'start' | 'end' | null>(null);
  const onSeekRef = useRef(onSeekSec);
  onSeekRef.current = onSeekSec;
  const onChangeTrimRef = useRef(onChangeTrim);
  onChangeTrimRef.current = onChangeTrim;
  const onCommitTrimRef = useRef(onCommitTrim);
  onCommitTrimRef.current = onCommitTrim;

  const displayPeaks = useMemo(() => {
    if (Array.isArray(peaks) && peaks.length >= 24) return peaks;
    return buildPlaceholderPeaks(mediaName.length * 0.7 || 2.1);
  }, [peaks, mediaName]);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (evt) => {
        const w = stageWidthRef.current;
        const dur = durationRef.current;
        if (w <= 0 || dur <= 0) return;
        const r = Math.max(0, Math.min(1, evt.nativeEvent.locationX / w));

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
        onSeekRef.current(Number((r * dur).toFixed(2)));
      },
      onPanResponderMove: (evt) => {
        const w = stageWidthRef.current;
        const dur = durationRef.current;
        if (w <= 0 || dur <= 0) return;
        const r = Math.max(0, Math.min(1, evt.nativeEvent.locationX / w));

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

        onSeekRef.current(Number((r * dur).toFixed(2)));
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

  const keptDuration = Math.max(0, effectiveTrimEnd - trimStartSec);
  const leftHandleX = stageWidth * trimStartRatio;
  const rightHandleX = stageWidth * trimEndRatio;

  return (
    <View style={styles.timelineCard}>
      {/* Pro Transport & Timecode Row */}
      <View style={styles.transportRow}>
        <Text style={styles.timeMono}>{formatSeconds(currentTimeSec)}</Text>

        <View style={styles.transportCenter}>
          <Pressable
            onPress={() => onSkipBy(-5)}
            disabled={!isReady}
            accessibilityLabel="Tua lùi 5 giây"
            style={({ pressed }) => [
              styles.skipBtn,
              !isReady && styles.disabled,
              pressed && { opacity: 0.72 },
            ]}
          >
            <Ionicons name="play-back-outline" size={18} color={COLORS.label} />
          </Pressable>

          <Pressable
            onPress={onTogglePlay}
            disabled={!isReady && !preparing}
            accessibilityLabel={isPlaying ? 'Tạm dừng' : 'Phát'}
            style={({ pressed }) => [
              styles.playCircle,
              (!isReady && !preparing) && styles.disabled,
              pressed && { opacity: 0.85 },
            ]}
          >
            {preparing && !isReady ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Ionicons
                name={isPlaying ? 'pause' : 'play'}
                size={22}
                color="#FFFFFF"
                style={!isPlaying ? { marginLeft: 2 } : undefined}
              />
            )}
          </Pressable>

          <Pressable
            onPress={() => onSkipBy(5)}
            disabled={!isReady}
            accessibilityLabel="Tua tới 5 giây"
            style={({ pressed }) => [
              styles.skipBtn,
              !isReady && styles.disabled,
              pressed && { opacity: 0.72 },
            ]}
          >
            <Ionicons name="play-forward-outline" size={18} color={COLORS.label} />
          </Pressable>
        </View>

        <View style={styles.rightCluster}>
          <Text style={styles.timeMonoRight}>
            {durationSec > 0 ? formatSeconds(durationSec) : '--:--'}
          </Text>
          {durationSec > 1.5 ? (
            <Pressable
              onPress={() => setTrimMode((prev) => !prev)}
              accessibilityLabel={trimMode ? 'Xong cắt đoạn' : 'Cắt đoạn trên sóng âm'}
              style={({ pressed }) => [
                styles.trimBtn,
                (trimMode || hasTrim) && styles.trimBtnActive,
                pressed && { opacity: 0.75 },
              ]}
            >
              <Ionicons
                name="cut-outline"
                size={16}
                color={trimMode || hasTrim ? COLORS.accent : COLORS.labelSecondary}
              />
            </Pressable>
          ) : null}
        </View>
      </View>

      {/* Interactive Full-Length Waveform */}
      <View
        style={styles.waveTouchArea}
        onLayout={handleLayout}
        {...panResponder.panHandlers}
      >
        <View style={styles.barsRow} pointerEvents="none">
          {displayPeaks.map((amp, idx) => {
            const barRatio = idx / Math.max(1, displayPeaks.length - 1);
            const inTrimRange =
              !hasTrim || (barRatio >= trimStartRatio && barRatio <= trimEndRatio);
            const isActive = barRatio <= playRatio;
            const barColor = !inTrimRange
              ? '#232328'
              : monitorMode === 'before'
                ? isActive
                  ? COLORS.labelSecondary
                  : '#3A3A3C'
                : isActive
                  ? COLORS.accent
                  : COLORS.waveInactive;
            return (
              <View
                key={idx}
                style={[
                  styles.bar,
                  {
                    height: `${Math.max(12, Math.round(amp * 92))}%`,
                    backgroundColor: barColor,
                  },
                ]}
              />
            );
          })}
        </View>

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

        {stageWidth > 0 && !trimMode ? (
          <View
            pointerEvents="none"
            style={[
              styles.playhead,
              {
                left: Math.max(1, Math.min(stageWidth - 3, playRatio * stageWidth - 1)),
                backgroundColor: monitorMode === 'before' ? COLORS.label : COLORS.accent,
              },
            ]}
          />
        ) : null}
      </View>

      {/* Trim readout bar (only shown when in trim mode or trimmed) */}
      {trimMode || hasTrim ? (
        <View style={styles.trimFooter}>
          <Text style={styles.trimMono}>
            {`Cắt: ${formatSeconds(trimStartSec)} – ${formatSeconds(effectiveTrimEnd)} · Giữ ${formatSeconds(keptDuration)}`}
          </Text>
          <View style={styles.trimFooterActions}>
            {hasTrim ? (
              <Pressable
                onPress={() => {
                  onChangeTrim(0, 0);
                  onCommitTrim();
                }}
                hitSlop={8}
              >
                <Text style={styles.trimClearText}>Xóa cắt</Text>
              </Pressable>
            ) : null}
            {trimMode ? (
              <Pressable onPress={() => setTrimMode(false)} hitSlop={8}>
                <Text style={styles.trimDoneText}>Xong</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  timelineCard: {
    backgroundColor: COLORS.stage,
    borderRadius: RADIUS.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.hairline,
    paddingHorizontal: 12,
    paddingTop: 10,
    paddingBottom: 12,
    marginTop: 12,
    ...SQUIRCLE,
  },
  transportRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
    minHeight: 48,
  },
  timeMono: {
    ...TYPE.caption,
    ...TYPE.mono,
    color: COLORS.labelSecondary,
    minWidth: 44,
  },
  timeMonoRight: {
    ...TYPE.caption,
    ...TYPE.mono,
    color: COLORS.labelSecondary,
    textAlign: 'right',
  },
  transportCenter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  skipBtn: {
    width: TOUCH.minSize,
    height: TOUCH.minSize,
    borderRadius: TOUCH.minSize / 2,
    backgroundColor: COLORS.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: COLORS.accentFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: {
    opacity: 0.42,
  },
  rightCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 6,
    minWidth: 82,
  },
  trimBtn: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.control,
    backgroundColor: COLORS.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.hairline,
    alignItems: 'center',
    justifyContent: 'center',
    ...SQUIRCLE,
  },
  trimBtnActive: {
    backgroundColor: COLORS.accentSoft,
    borderColor: COLORS.accentBorder,
  },
  waveTouchArea: {
    height: 68,
    justifyContent: 'center',
    position: 'relative',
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
    height: 18,
    borderRadius: 1,
    backgroundColor: '#FFFFFF',
  },
  playhead: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 2.5,
    borderRadius: 2,
  },
  trimFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.hairline,
  },
  trimMono: {
    ...TYPE.caption,
    ...TYPE.mono,
    color: COLORS.accent,
    fontWeight: '600',
  },
  trimFooterActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  trimClearText: {
    ...TYPE.caption,
    color: COLORS.dangerText,
    fontWeight: '600',
  },
  trimDoneText: {
    ...TYPE.caption,
    color: COLORS.accent,
    fontWeight: '700',
  },
});
