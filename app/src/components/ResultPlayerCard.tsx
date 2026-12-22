import React, { useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useVideoPlayer, VideoView } from 'expo-video';
import { RenderResponse } from '../types/studio';
import { COLORS, RADIUS, SQUIRCLE, TOUCH, TYPE } from '../constants/theme';
import { formatBytes, formatSeconds } from '../utils/format';
import { saveOrShareFile, saveToGallery } from '../services/api';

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
  const [savingGallery, setSavingGallery] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [saveMsg, setSaveMsg] = useState<string | null>(null);

  const handleSaveGallery = async () => {
    setSavingGallery(true);
    setSaveMsg(null);
    try {
      const msg = await saveToGallery(result.downloadUrl, result.filename);
      setSaveMsg(msg);
    } catch (err: any) {
      setSaveMsg(`Lỗi lưu Thư viện: ${err?.message || 'Thử lại sau.'}`);
    } finally {
      setSavingGallery(false);
    }
  };

  const handleShare = async () => {
    setSharing(true);
    setSaveMsg(null);
    try {
      const action = await saveOrShareFile(
        result.downloadUrl,
        result.filename,
        result.mimeType
      );
      setSaveMsg(
        action === 'shared'
          ? 'Đã mở bảng chia sẻ.'
          : 'Đã bắt đầu tải file về thiết bị.'
      );
    } catch (err: any) {
      setSaveMsg(`Lỗi chia sẻ: ${err?.message || 'Thử lại sau.'}`);
    } finally {
      setSharing(false);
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

      {Platform.OS === 'web' ? (
        <Pressable
          onPress={handleShare}
          disabled={sharing}
          style={({ pressed }) => [
            styles.downloadBtn,
            sharing && { opacity: 0.7 },
            pressed && { opacity: 0.85 },
          ]}
        >
          {sharing ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Ionicons name="download-outline" size={20} color="#FFFFFF" />
          )}
          <Text style={styles.downloadBtnText}>
            {sharing ? 'Đang chuẩn bị...' : 'Tải về máy'}
          </Text>
        </Pressable>
      ) : (
        <View style={styles.actionRow}>
          <Pressable
            onPress={handleSaveGallery}
            disabled={savingGallery || sharing}
            style={({ pressed }) => [
              styles.galleryBtn,
              (savingGallery || sharing) && { opacity: 0.7 },
              pressed && { opacity: 0.85 },
            ]}
          >
            {savingGallery ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Ionicons name="albums-outline" size={19} color="#FFFFFF" />
            )}
            <Text style={styles.downloadBtnText}>
              {savingGallery ? 'Đang lưu...' : 'Lưu Thư viện'}
            </Text>
          </Pressable>

          <Pressable
            onPress={handleShare}
            disabled={savingGallery || sharing}
            style={({ pressed }) => [
              styles.shareBtn,
              (savingGallery || sharing) && { opacity: 0.7 },
              pressed && { opacity: 0.8 },
            ]}
          >
            {sharing ? (
              <ActivityIndicator size="small" color={COLORS.label} />
            ) : (
              <Ionicons name="share-outline" size={19} color={COLORS.label} />
            )}
            <Text style={styles.shareBtnText}>Chia sẻ</Text>
          </Pressable>
        </View>
      )}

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
  actionRow: {
    flexDirection: 'row',
    gap: TOUCH.gap,
  },
  galleryBtn: {
    flex: 1,
    minHeight: TOUCH.minSize,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.accentFill,
    paddingHorizontal: 14,
    borderRadius: RADIUS.control,
    ...SQUIRCLE,
  },
  shareBtn: {
    minHeight: TOUCH.minSize,
    minWidth: 108,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.hairlineStrong,
    paddingHorizontal: 14,
    borderRadius: RADIUS.control,
    ...SQUIRCLE,
  },
  shareBtnText: {
    ...TYPE.subheadline,
    color: COLORS.label,
    fontWeight: '600',
  },
  downloadBtnText: {
    ...TYPE.subheadline,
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
