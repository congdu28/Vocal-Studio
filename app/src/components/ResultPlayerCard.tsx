import React, { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useVideoPlayer, VideoView } from 'expo-video';
import { RenderResponse } from '../types/studio';
import { COLORS } from '../constants/theme';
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
          ? 'Đã mở bảng chia sẻ / lưu về máy.'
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
        <View style={styles.doneBadge}>
          <Ionicons name="checkmark-circle" size={18} color={COLORS.success} />
          <Text style={styles.doneText}>Xuất bản Studio thành công!</Text>
        </View>
        <Text style={styles.meta}>
          {result.format.toUpperCase()} • {formatSeconds(result.duration)} •{' '}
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
          <Ionicons name="download-outline" size={19} color="#FFFFFF" />
        )}
        <Text style={styles.downloadBtnText}>
          {saving ? 'Đang chuẩn bị file...' : 'Tải về / Chia sẻ lên TikTok, Facebook, Zalo'}
        </Text>
      </Pressable>

      {saveMsg ? <Text style={styles.saveMsg}>{saveMsg}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginTop: 14,
    padding: 14,
    borderRadius: 14,
    backgroundColor: 'rgba(34, 197, 94, 0.08)',
    borderWidth: 1.5,
    borderColor: 'rgba(34, 197, 94, 0.4)',
  },
  header: {
    marginBottom: 10,
  },
  doneBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  doneText: {
    color: '#86EFAC',
    fontSize: 14.5,
    fontWeight: '700',
  },
  meta: {
    color: COLORS.textSecondary,
    fontSize: 12,
  },
  videoWrap: {
    width: '100%',
    height: 240,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#000000',
    marginBottom: 10,
  },
  videoView: {
    width: '100%',
    height: '100%',
  },
  audioBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  audioPlayBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: COLORS.success,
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
    backgroundColor: COLORS.success,
  },
  timeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  timeText: {
    color: COLORS.textMuted,
    fontSize: 11,
  },
  filename: {
    color: COLORS.textSecondary,
    fontSize: 12,
    marginBottom: 10,
  },
  downloadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.success,
    paddingVertical: 13,
    paddingHorizontal: 14,
    borderRadius: 12,
  },
  downloadBtnText: {
    color: '#052E16',
    fontSize: 13.5,
    fontWeight: '800',
  },
  saveMsg: {
    color: '#86EFAC',
    fontSize: 12,
    textAlign: 'center',
    marginTop: 8,
  },
});
