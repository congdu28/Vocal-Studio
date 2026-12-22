import React, { useEffect, useRef, useState } from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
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
import { COLORS } from '../constants/theme';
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
          // ignore if beat failed to start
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
      setErrorMsg('Vui lòng cấp quyền Micro để thu âm trực tiếp trong ứng dụng.');
      return;
    }

    if (previewStatus.playing) {
      previewPlayer.pause();
    }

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
      if (previewStatus.currentTime >= dur - 0.25) {
        previewPlayer.seekTo(0);
      }
      previewPlayer.play();
    }
  };

  const handleUseRecording = () => {
    if (!recordedUri) return;
    if (previewStatus.playing) previewPlayer.pause();
    const ext = Platform.OS === 'web' ? 'webm' : 'm4a';
    const mimeType = Platform.OS === 'web' ? 'audio/webm' : 'audio/mp4';
    const vocalMedia: SelectedMedia = {
      uri: recordedUri,
      name: `thu_am_vocal_${Date.now()}.${ext}`,
      mimeType,
      isVideo: false,
      durationSec: recordedDurationSec > 0 ? recordedDurationSec : undefined,
    };
    onSendToStudio(vocalMedia, beat);
  };

  const isRecording = recorderState.isRecording;
  const elapsedSec = isRecording
    ? (recorderState.durationMillis || 0) / 1000
    : recordedDurationSec;

  const previewDur = previewStatus.duration || recordedDurationSec || 1;
  const previewPct = Math.min(100, ((previewStatus.currentTime || 0) / previewDur) * 100);

  return (
    <View style={styles.container}>
      <View style={styles.tipBanner}>
        <Ionicons name="headset" size={18} color={COLORS.cyan} />
        <Text style={styles.tipText}>
          Mẹo phòng thu: Đeo tai nghe có dây khi bật Beat để mic chỉ thu riêng giọng hát sạch sẽ!
        </Text>
      </View>

      <MediaPickerCard
        title="Chọn Beat Karaoke (tuỳ chọn)"
        subtitle="Khi bấm Thu âm, beat sẽ tự động phát để bạn hát theo đúng nhịp."
        media={beat}
        acceptMode="audio-only"
        accentColor={COLORS.cyan}
        onSelect={(m) => handleSetBeat(m)}
        onClear={() => handleSetBeat(null)}
      />

      <View style={styles.studioBox}>
        <View style={styles.switchRow}>
          <Text style={styles.switchLabel}>Đếm ngược 3 giây trước khi thu</Text>
          <Switch
            value={useCountdown}
            onValueChange={setUseCountdown}
            disabled={isRecording || countdown !== null}
            trackColor={{ false: '#2A334E', true: COLORS.primary }}
            thumbColor="#FFFFFF"
          />
        </View>

        <View style={styles.micStage}>
          <Text
            style={[
              styles.timerText,
              isRecording && { color: '#FB7185' },
              countdown !== null && { color: COLORS.warning },
            ]}
          >
            {countdown !== null ? `Bắt đầu sau ${countdown}...` : formatSeconds(elapsedSec)}
          </Text>

          <Text style={styles.stageHint}>
            {isRecording
              ? 'Đang thu âm giọng hát... Bấm dừng khi hát xong.'
              : countdown !== null
                ? 'Hít thở sâu chuẩn bị vào nhịp!'
                : recordedUri
                  ? 'Nghe lại bản thu hoặc bấm "Chỉnh Studio ngay".'
                  : 'Nhấn nút micro bên dưới để bắt đầu thu.'}
          </Text>

          <Pressable
            onPress={isRecording || countdown !== null ? handleStopPress : handleStartPress}
            style={({ pressed }) => [
              styles.recordCircle,
              (isRecording || countdown !== null) && styles.recordCircleActive,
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
                name={isRecording || countdown !== null ? 'stop' : 'mic'}
                size={36}
                color="#FFFFFF"
              />
            </View>
          </Pressable>
        </View>

        {errorMsg ? (
          <View style={styles.errBox}>
            <Ionicons name="alert-circle" size={16} color={COLORS.danger} />
            <Text style={styles.errText}>{errorMsg}</Text>
          </View>
        ) : null}

        {recordedUri && !isRecording ? (
          <View style={styles.reviewBox}>
            <Text style={styles.reviewTitle}>Bản thu vừa xong</Text>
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
                <Ionicons name="refresh" size={16} color={COLORS.text} />
                <Text style={styles.retryBtnText}>Thu lại</Text>
              </Pressable>

              <Pressable onPress={handleUseRecording} style={styles.sendBtn}>
                <Ionicons name="sparkles" size={17} color="#FFFFFF" />
                <Text style={styles.sendBtnText}>
                  {beat ? 'Chỉnh Studio + Ghép Beat →' : 'Chỉnh Studio ngay →'}
                </Text>
              </Pressable>
            </View>
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 16,
  },
  tipBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    backgroundColor: 'rgba(56, 189, 248, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.3)',
    borderRadius: 12,
    padding: 11,
    marginBottom: 12,
  },
  tipText: {
    flex: 1,
    color: '#BAE6FD',
    fontSize: 12.5,
    lineHeight: 18,
  },
  studioBox: {
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  switchLabel: {
    color: COLORS.text,
    fontSize: 13.5,
    fontWeight: '600',
  },
  micStage: {
    alignItems: 'center',
    paddingVertical: 14,
  },
  timerText: {
    color: COLORS.text,
    fontSize: 34,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    marginBottom: 6,
  },
  stageHint: {
    color: COLORS.textSecondary,
    fontSize: 12.5,
    textAlign: 'center',
    marginBottom: 18,
  },
  recordCircle: {
    width: 106,
    height: 106,
    borderRadius: 53,
    backgroundColor: 'rgba(239, 68, 68, 0.18)',
    borderWidth: 2,
    borderColor: 'rgba(239, 68, 68, 0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  recordCircleActive: {
    backgroundColor: 'rgba(239, 68, 68, 0.32)',
    borderColor: '#FB7185',
  },
  recordInner: {
    width: 82,
    height: 82,
    borderRadius: 41,
    backgroundColor: '#EF4444',
    alignItems: 'center',
    justifyContent: 'center',
  },
  recordInnerStop: {
    borderRadius: 22,
    backgroundColor: '#DC2626',
  },
  errBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    borderRadius: 10,
    padding: 10,
    marginTop: 8,
  },
  errText: {
    flex: 1,
    color: '#FCA5A5',
    fontSize: 12.5,
  },
  reviewBox: {
    marginTop: 14,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  reviewTitle: {
    color: COLORS.text,
    fontSize: 13.5,
    fontWeight: '700',
    marginBottom: 10,
  },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
  },
  playBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  barBg: {
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.surfaceHover,
    overflow: 'hidden',
    marginBottom: 5,
  },
  barFill: {
    height: '100%',
    borderRadius: 3,
    backgroundColor: COLORS.primaryLight,
  },
  timeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  timeSmall: {
    color: COLORS.textMuted,
    fontSize: 11,
  },
  reviewActions: {
    flexDirection: 'row',
    gap: 8,
  },
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 11,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  retryBtnText: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '600',
  },
  sendBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: 11,
    backgroundColor: COLORS.primary,
  },
  sendBtnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '800',
  },
});
