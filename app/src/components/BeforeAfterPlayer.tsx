import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { COLORS } from '../constants/theme';
import { formatSeconds } from '../utils/format';

interface BeforeAfterPlayerProps {
  beforeUrl: string;
  afterUrl: string;
  previewStart: number;
  previewDuration: number;
}

export function BeforeAfterPlayer({
  beforeUrl,
  afterUrl,
  previewStart,
  previewDuration,
}: BeforeAfterPlayerProps) {
  const [mode, setMode] = useState<'after' | 'before'>('after');

  const beforePlayer = useAudioPlayer(beforeUrl, { updateInterval: 200 });
  const afterPlayer = useAudioPlayer(afterUrl, { updateInterval: 200 });

  const beforeStatus = useAudioPlayerStatus(beforePlayer);
  const afterStatus = useAudioPlayerStatus(afterPlayer);

  const activePlayer = mode === 'after' ? afterPlayer : beforePlayer;
  const activeStatus = mode === 'after' ? afterStatus : beforeStatus;
  const otherPlayer = mode === 'after' ? beforePlayer : afterPlayer;

  // Khi chuyển nguồn URL mới, reset về đầu
  useEffect(() => {
    setMode('after');
  }, [beforeUrl, afterUrl]);

  const isPlaying = activeStatus.playing || beforeStatus.playing || afterStatus.playing;
  const currentTime = activeStatus.currentTime || 0;
  const duration = activeStatus.duration || previewDuration || 15;
  const progress = duration > 0 ? Math.min(1, currentTime / duration) : 0;

  const handleTogglePlay = () => {
    if (activeStatus.playing) {
      activePlayer.pause();
    } else {
      otherPlayer.pause();
      if (duration > 0 && currentTime >= duration - 0.25) {
        activePlayer.seekTo(0);
      }
      activePlayer.play();
    }
  };

  const handleSwitchMode = (nextMode: 'before' | 'after') => {
    if (nextMode === mode) return;
    const wasPlaying = activeStatus.playing;
    const pos = activeStatus.currentTime || 0;

    activePlayer.pause();
    const targetPlayer = nextMode === 'after' ? afterPlayer : beforePlayer;
    targetPlayer.seekTo(pos);
    setMode(nextMode);
    if (wasPlaying) {
      targetPlayer.play();
    }
  };

  const handleRestart = () => {
    otherPlayer.pause();
    activePlayer.seekTo(0);
    activePlayer.play();
  };

  return (
    <View style={styles.card}>
      <View style={styles.topRow}>
        <Text style={styles.title}>So sánh Trước / Sau</Text>
        <Text style={styles.rangeTag}>
          Đoạn {formatSeconds(previewStart)} – {formatSeconds(previewStart + previewDuration)}
        </Text>
      </View>

      <View style={styles.switchTrack}>
        <Pressable
          onPress={() => handleSwitchMode('before')}
          style={[
            styles.switchBtn,
            mode === 'before' && styles.switchBtnBeforeActive,
          ]}
        >
          <Text
            style={[
              styles.switchText,
              mode === 'before' && styles.switchTextActive,
            ]}
          >
            Bản gốc (Điện thoại)
          </Text>
        </Pressable>

        <Pressable
          onPress={() => handleSwitchMode('after')}
          style={[
            styles.switchBtn,
            mode === 'after' && styles.switchBtnAfterActive,
          ]}
        >
          <Ionicons
            name="sparkles"
            size={14}
            color={mode === 'after' ? '#FFFFFF' : COLORS.textSecondary}
          />
          <Text
            style={[
              styles.switchText,
              mode === 'after' && styles.switchTextActive,
            ]}
          >
            Đã xử lý Studio
          </Text>
        </Pressable>
      </View>

      <View style={styles.playerRow}>
        <Pressable
          onPress={handleTogglePlay}
          style={({ pressed }) => [
            styles.playBtn,
            mode === 'after'
              ? { backgroundColor: COLORS.primary }
              : { backgroundColor: COLORS.surfaceHover },
            pressed && { opacity: 0.85 },
          ]}
        >
          <Ionicons
            name={isPlaying ? 'pause' : 'play'}
            size={22}
            color="#FFFFFF"
            style={!isPlaying ? { marginLeft: 2 } : undefined}
          />
        </Pressable>

        <View style={styles.progressCol}>
          <View style={styles.barBg}>
            <View
              style={[
                styles.barFill,
                {
                  width: `${progress * 100}%`,
                  backgroundColor: mode === 'after' ? COLORS.primaryLight : '#94A3B8',
                },
              ]}
            />
          </View>
          <View style={styles.timeRow}>
            <Text style={styles.timeText}>{formatSeconds(currentTime)}</Text>
            <Text style={styles.modeLabel}>
              {mode === 'after' ? 'Đang nghe: STUDIO' : 'Đang nghe: GỐC'}
            </Text>
            <Text style={styles.timeText}>{formatSeconds(duration)}</Text>
          </View>
        </View>

        <Pressable onPress={handleRestart} style={styles.restartBtn} hitSlop={8}>
          <Ionicons name="refresh" size={18} color={COLORS.textSecondary} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#0E1220',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    padding: 14,
    marginTop: 12,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  title: {
    color: COLORS.text,
    fontSize: 13.5,
    fontWeight: '700',
  },
  rangeTag: {
    color: COLORS.cyan,
    fontSize: 11.5,
    fontWeight: '600',
  },
  switchTrack: {
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    borderRadius: 11,
    padding: 3,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 12,
    gap: 4,
  },
  switchBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 9,
    borderRadius: 8,
  },
  switchBtnBeforeActive: {
    backgroundColor: '#334155',
  },
  switchBtnAfterActive: {
    backgroundColor: COLORS.primary,
  },
  switchText: {
    color: COLORS.textSecondary,
    fontSize: 12.5,
    fontWeight: '600',
  },
  switchTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  playerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  playBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressCol: {
    flex: 1,
  },
  barBg: {
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.surfaceHover,
    overflow: 'hidden',
    marginBottom: 6,
  },
  barFill: {
    height: '100%',
    borderRadius: 3,
  },
  timeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  timeText: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontVariant: ['tabular-nums'],
  },
  modeLabel: {
    color: COLORS.textSecondary,
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  restartBtn: {
    width: 34,
    height: 34,
    borderRadius: 9,
    backgroundColor: COLORS.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
