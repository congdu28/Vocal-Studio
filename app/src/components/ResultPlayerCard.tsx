import React, { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useVideoPlayer, VideoView } from 'expo-video';
import { RenderResponse } from '../types/studio';
import { COLORS, RADIUS, SQUIRCLE, TOUCH, TYPE } from '../constants/theme';
import { formatBytes, formatSeconds } from '../utils/format';
import { saveOrShareFile } from '../services/api';

interface ResultPlayerCardProps {
  result: RenderResponse;
}

function FinalAudioPreview({ url, duration }: { url: string; duration: number }) {
  const player = useAudioPlayer(url, { updateInterval: 250 });
  const status = useAudioPlayerStatus(player);
  const current = status.currentTime || 0;
  const total = status.duration || duration || 1;
  const pct = Math.min(100, (current / total) * 100);

  return (
    <View style={styles.audioBox}>
      <Pressable
        onPress={() => {
          if (status.playing) {
            player.pause();
          } else {
            if (current >= total - 0.25) player.seekTo(0);
            player.play();
          }
        }}
        style={styles.audioPlayBtn}
      >
        <Ionicons
          name={status.playing ? 'pause' : 'play'}
          size={20}
          color="#FFFFFF"
          style={!status.playing ? { marginLeft: 2 } : undefined}
        />
      </Pressable>
      <View style={{ flex: 1 }}>
        <View style={styles.barBg}>
          <View style={[styles.barFill, { width: `${pct}%` }]} />
        </View>
        <View style={styles.timeRow}>
          <Text style={styles.timeText}>{formatSeconds(current)}</Text>
          <Text style={styles.timeText}>{formatSeconds(total)}</Text>
        </View>
      </View>
    </View>
  );
}

function FinalVideoPreview({ url }: { url: string }) {
  const player = useVideoPlayer(url, (p) => {
    p.loop = false;
  });

  return (
    <View style={styles.videoWrap}>
      <VideoView
        style={styles.videoView}
        player={player}
        nativeControls
        contentFit="contain"
        playsInline
      />
    </View>
  );
}

export function ResultPlayerCard({ result }: ResultPlayerCardProps) {
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState<string | null>(null);

  const handleSave = async () => {
    setSaving(true);
    setSaveMsg(null);
    try {
      const action = await saveOrShareFile(
        result.downloadUrl,
        result.filename,
        result.mimeType
      );
      setSaveMsg(
        action === 'shared'
          ? 'Đã mở bảng chia sẻ / lưu về thiết bị.'
          : 'Đã bắt đầu tải file về thiết bị.'
      );
    } catch (err: any) {
      setSaveMsg(`Lỗi lưu file: ${err?.message || 'Thử lại sau.'}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={styles.doneRow}>
          <Ionicons name="checkmark-circle-outline" size={20} color={COLORS.success} />
          <Text style={styles.doneText}>Đã xuất bản Studio</Text>
        </View>
        <Text style={styles.meta}>
          {result.format.toUpperCase()} · {formatSeconds(result.duration)} ·{' '}
          {formatBytes(result.sizeBytes)}
        </Text>
      </View>

      {result.isVideo ? (
        <FinalVideoPreview url={result.downloadUrl} />
      ) : (
        <FinalAudioPreview url={result.downloadUrl} duration={result.duration} />
      )}

      <Text style={styles.filename} numberOfLines={1}>
        {result.filename}
      </Text>

      <Pressable
        onPress={handleSave}
        disabled={saving}
        style={({ pressed }) => [
          styles.downloadBtn,
          saving && { opacity: 0.7 },
          pressed && { opacity: 0.85 },
        ]}
      >
        {saving ? (
          <ActivityIndicator size="small" color="#FFFFFF" />
        ) : (
          <Ionicons name="download-outline" size={20} color="#FFFFFF" />
        )}
        <Text style={styles.downloadBtnText}>
          {saving ? 'Đang chuẩn bị...' : 'Tải về / Chia sẻ'}
        </Text>
      </Pressable>

      {saveMsg ? <Text style={styles.saveMsg}>{saveMsg}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginTop: 16,
    padding: 14,
    borderRadius: RADIUS.card,
    backgroundColor: COLORS.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.hairlineStrong,
    ...SQUIRCLE,
  },
  header: {
    marginBottom: 12,
  },
  doneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  doneText: {
    ...TYPE.headline,
    color: COLORS.label,
  },
  meta: {
    ...TYPE.caption,
    ...TYPE.mono,
    color: COLORS.labelSecondary,
  },
  videoWrap: {
    width: '100%',
    height: 220,
    borderRadius: RADIUS.control,
    overflow: 'hidden',
    backgroundColor: '#000000',
    marginBottom: 10,
    ...SQUIRCLE,
  },
  videoView: {
    width: '100%',
    height: '100%',
  },
  audioBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: COLORS.stage,
    borderRadius: RADIUS.control,
    padding: 10,
    marginBottom: 10,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.hairline,
    ...SQUIRCLE,
  },
  audioPlayBtn: {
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
  timeText: {
    ...TYPE.caption,
    ...TYPE.mono,
    color: COLORS.labelSecondary,
  },
  filename: {
    ...TYPE.caption,
    ...TYPE.mono,
    color: COLORS.labelTertiary,
    marginBottom: 12,
  },
  downloadBtn: {
    minHeight: TOUCH.minSize,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.accentFill,
    paddingHorizontal: 16,
    borderRadius: RADIUS.control,
    ...SQUIRCLE,
  },
  downloadBtnText: {
    ...TYPE.callout,
    color: '#FFFFFF',
    fontWeight: '600',
  },
  saveMsg: {
    ...TYPE.caption,
    color: COLORS.labelSecondary,
    textAlign: 'center',
    marginTop: 8,
  },
});
