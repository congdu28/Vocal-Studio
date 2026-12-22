import React, { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioPlayer,
  useAudioPlayerStatus,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import { COLORS, RADIUS, SQUIRCLE, TOUCH, TYPE } from '../constants/theme';
import { SelectedMedia } from '../types/studio';
import { formatSeconds } from '../utils/format';
import { MediaPickerCard } from './MediaPickerCard';

interface RecorderStudioProps {
  initialBeat: SelectedMedia | null;
  onBeatChange: (beat: SelectedMedia | null) => void;
  onSendToStudio: (vocal: SelectedMedia, beat: SelectedMedia | null) => void;
}

export function RecorderStudio({
  initialBeat,
  onBeatChange,
  onSendToStudio,
}: RecorderStudioProps) {
  const [beat, setBeat] = useState<SelectedMedia | null>(initialBeat);
  const [useCountdown, setUseCountdown] = useState(true);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [recordedUri, setRecordedUri] = useState<string | null>(null);
  const [recordedDurationSec, setRecordedDurationSec] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const countdownTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recorderState = useAudioRecorderState(recorder, 200);

  const beatPlayer = useAudioPlayer(beat?.uri || null, { updateInterval: 250 });
  const previewPlayer = useAudioPlayer(recordedUri, { updateInterval: 250 });
  const previewStatus = useAudioPlayerStatus(previewPlayer);

  useEffect(() => {
    setBeat(initialBeat);
  }, [initialBeat]);

  useEffect(() => {
    return () => {
      if (countdownTimerRef.current) clearInterval(countdownTimerRef.current);
    };
  }, []);

  const handleSetBeat = (nextBeat: SelectedMedia | null) => {
    setBeat(nextBeat);
    onBeatChange(nextBeat);
  };

  const beginActualRecording = async () => {
    setErrorMsg(null);
    setRecordedUri(null);
    try {
      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });
      await recorder.prepareToRecordAsync();
      if (beat) {
        try {
          beatPlayer.seekTo(0);
          beatPlayer.play();
        } catch {
          // ignore
        }
      }
      recorder.record();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Không thể bắt đầu thu âm. Kiểm tra quyền Micro.');
    }
  };

  const handleStartPress = async () => {
    setErrorMsg(null);
    const perm = await requestRecordingPermissionsAsync();
    if (!perm.granted) {
      setErrorMsg('Vui lòng cấp quyền Micro để thu âm trực tiếp.');
      return;
    }

    if (previewStatus.playing) previewPlayer.pause();

    if (!useCountdown) {
      await beginActualRecording();
      return;
    }

    setCountdown(3);
    let current = 3;
    if (countdownTimerRef.current) clearInterval(countdownTimerRef.current);
    countdownTimerRef.current = setInterval(() => {
      current -= 1;
      if (current <= 0) {
        if (countdownTimerRef.current) clearInterval(countdownTimerRef.current);
        countdownTimerRef.current = null;
        setCountdown(null);
        void beginActualRecording();
      } else {
        setCountdown(current);
      }
    }, 1000);
  };

  const handleStopPress = async () => {
    if (countdownTimerRef.current) {
      clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = null;
      setCountdown(null);
      return;
    }
    try {
      beatPlayer.pause();
      const durationBeforeStop = (recorderState.durationMillis || 0) / 1000;
      await recorder.stop();
      await setAudioModeAsync({
        allowsRecording: false,
        playsInSilentMode: true,
      });
      const uri = recorder.uri;
      if (uri) {
        setRecordedUri(uri);
        setRecordedDurationSec(durationBeforeStop || recorder.currentTime || 0);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Lỗi khi dừng thu âm.');
    }
  };

  const handleTogglePreview = () => {
    if (!recordedUri) return;
    if (previewStatus.playing) {
      previewPlayer.pause();
    } else {
      const dur = previewStatus.duration || recordedDurationSec || 1;
      if (previewStatus.currentTime >= dur - 0.25) previewPlayer.seekTo(0);
      previewPlayer.play();
    }
  };

  const handleUseRecording = () => {
    if (!recordedUri) return;
    if (previewStatus.playing) previewPlayer.pause();
    const ext = Platform.OS === 'web' ? 'webm' : 'm4a';
    const mimeType = Platform.OS === 'web' ? 'audio/webm' : 'audio/mp4';
    onSendToStudio(
      {
        uri: recordedUri,
        name: `thu_am_vocal_${Date.now()}.${ext}`,
        mimeType,
        isVideo: false,
        durationSec: recordedDurationSec > 0 ? recordedDurationSec : undefined,
      },
      beat
    );
  };

  const isRecording = recorderState.isRecording;
  const elapsedSec = isRecording
    ? (recorderState.durationMillis || 0) / 1000
    : recordedDurationSec;

  const previewDur = previewStatus.duration || recordedDurationSec || 1;
  const previewPct = Math.min(100, ((previewStatus.currentTime || 0) / previewDur) * 100);

  return (
    <View style={styles.container}>
      <Text style={styles.pageTitle}>Thu Âm Studio</Text>
      <Text style={styles.pageSub}>
        Đeo tai nghe khi bật Beat để mic chỉ thu riêng giọng hát sạch sẽ.
      </Text>

      <View style={styles.studioStage}>
        <Text
          style={[
            styles.timerMono,
            isRecording && { color: COLORS.recordRed },
          ]}
        >
          {countdown !== null ? `0:0${countdown}` : formatSeconds(elapsedSec)}
        </Text>

        <Text style={styles.stageCaption}>
          {countdown !== null
            ? 'Chuẩn bị vào nhịp...'
            : isRecording
              ? 'Đang thu âm'
              : recordedUri
                ? 'Đã thu xong bản nháp'
                : 'Chạm nút đỏ để bắt đầu thu'}
        </Text>

        <Pressable
          onPress={isRecording || countdown !== null ? handleStopPress : handleStartPress}
          accessibilityLabel={isRecording ? 'Dừng thu âm' : 'Bắt đầu thu âm'}
          style={({ pressed }) => [
            styles.recordOuter,
            (isRecording || countdown !== null) && styles.recordOuterActive,
            pressed && { transform: [{ scale: 0.96 }] },
          ]}
        >
          <View
            style={[
              styles.recordInner,
              (isRecording || countdown !== null) && styles.recordInnerStop,
            ]}
          >
            <Ionicons
              name={isRecording || countdown !== null ? 'stop' : 'mic-outline'}
              size={34}
              color="#FFFFFF"
            />
          </View>
        </Pressable>

        <View style={styles.optionRow}>
          <Text style={styles.optionLabel}>Đếm ngược 3 giây</Text>
          <Switch
            value={useCountdown}
            onValueChange={setUseCountdown}
            disabled={isRecording || countdown !== null}
            trackColor={{ false: '#3A3A3C', true: COLORS.accentFill }}
            thumbColor="#FFFFFF"
          />
        </View>

        {errorMsg ? (
          <View style={styles.errBox}>
            <Ionicons name="alert-circle-outline" size={18} color={COLORS.dangerText} />
            <Text style={styles.errText}>{errorMsg}</Text>
          </View>
        ) : null}

        {recordedUri && !isRecording ? (
          <View style={styles.reviewBox}>
            <View style={styles.previewRow}>
              <Pressable onPress={handleTogglePreview} style={styles.playBtn}>
                <Ionicons
                  name={previewStatus.playing ? 'pause' : 'play'}
                  size={20}
                  color="#FFFFFF"
                  style={!previewStatus.playing ? { marginLeft: 2 } : undefined}
                />
              </Pressable>
              <View style={{ flex: 1 }}>
                <View style={styles.barBg}>
                  <View style={[styles.barFill, { width: `${previewPct}%` }]} />
                </View>
                <View style={styles.timeRow}>
                  <Text style={styles.timeSmall}>{formatSeconds(previewStatus.currentTime)}</Text>
                  <Text style={styles.timeSmall}>{formatSeconds(previewDur)}</Text>
                </View>
              </View>
            </View>

            <View style={styles.reviewActions}>
              <Pressable
                onPress={() => {
                  setRecordedUri(null);
                  setRecordedDurationSec(0);
                }}
                style={styles.retryBtn}
              >
                <Ionicons name="refresh-outline" size={18} color={COLORS.label} />
                <Text style={styles.retryText}>Thu lại</Text>
              </Pressable>

              <Pressable onPress={handleUseRecording} style={styles.sendBtn}>
                <Text style={styles.sendText}>Chỉnh Studio</Text>
                <Ionicons name="arrow-forward" size={18} color="#FFFFFF" />
              </Pressable>
            </View>
          </View>
        ) : null}
      </View>

      <MediaPickerCard
        title="Beat Karaoke (tuỳ chọn)"
        subtitle="Tự động phát nền khi bấm nút thu âm."
        media={beat}
        acceptMode="audio-only"
        onSelect={handleSetBeat}
        onClear={() => handleSetBeat(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingTop: 4,
  },
  pageTitle: {
    ...TYPE.title2,
    color: COLORS.label,
    marginBottom: 4,
  },
  pageSub: {
    ...TYPE.subheadline,
    color: COLORS.labelSecondary,
    marginBottom: 16,
  },
  studioStage: {
    backgroundColor: COLORS.glassCard,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    borderColor: COLORS.hairline,
    borderTopColor: 'rgba(255, 255, 255, 0.17)',
    padding: 20,
    marginBottom: 16,
    alignItems: 'center',
    ...SQUIRCLE,
  },
  timerMono: {
    ...TYPE.mono,
    fontSize: 42,
    fontWeight: '700',
    color: COLORS.label,
    marginBottom: 4,
  },
  stageCaption: {
    ...TYPE.subheadline,
    color: COLORS.labelSecondary,
    marginBottom: 22,
  },
  recordOuter: {
    width: 96,
    height: 96,
    borderRadius: 48,
    borderWidth: 2,
    borderColor: 'rgba(255, 69, 58, 0.55)',
    backgroundColor: COLORS.recordRedSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  recordOuterActive: {
    borderColor: COLORS.recordRed,
  },
  recordInner: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: COLORS.recordRed,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recordInnerStop: {
    borderRadius: 16,
  },
  optionRow: {
    width: '100%',
    minHeight: TOUCH.minSize,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.hairline,
    paddingTop: 12,
  },
  optionLabel: {
    ...TYPE.body,
    color: COLORS.label,
  },
  errBox: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.recordRedSoft,
    padding: 12,
    borderRadius: RADIUS.control,
    marginTop: 12,
    ...SQUIRCLE,
  },
  errText: {
    ...TYPE.footnote,
    color: '#FFB4AE',
    flex: 1,
  },
  reviewBox: {
    width: '100%',
    marginTop: 14,
    paddingTop: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.hairline,
  },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 14,
  },
  playBtn: {
    width: TOUCH.minSize,
    height: TOUCH.minSize,
    borderRadius: TOUCH.minSize / 2,
    backgroundColor: COLORS.accentFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  barBg: {
    height: 4,
    borderRadius: 2,
    backgroundColor: '#3A3A3C',
    overflow: 'hidden',
    marginBottom: 6,
  },
  barFill: {
    height: '100%',
    borderRadius: 2,
    backgroundColor: COLORS.accent,
  },
  timeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  timeSmall: {
    ...TYPE.caption,
    ...TYPE.mono,
    color: COLORS.labelSecondary,
  },
  reviewActions: {
    flexDirection: 'row',
    gap: TOUCH.gap,
  },
  retryBtn: {
    minHeight: TOUCH.minSize,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 18,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.glassPill,
    borderWidth: 1,
    borderColor: COLORS.hairline,
  },
  retryText: {
    ...TYPE.subheadline,
    color: COLORS.label,
    fontWeight: '600',
  },
  sendBtn: {
    flex: 1,
    minHeight: TOUCH.minSize,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 18,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.accentFill,
  },
  sendText: {
    ...TYPE.subheadline,
    color: '#FFFFFF',
    fontWeight: '600',
  },
});
