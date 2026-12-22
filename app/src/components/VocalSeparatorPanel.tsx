import React, { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { COLORS } from '../constants/theme';
import { AiCapabilities, SelectedMedia, SeparateResponse } from '../types/studio';
import { requestSeparate, saveOrShareFile } from '../services/api';
import { formatBytes, formatSeconds } from '../utils/format';
import { MediaPickerCard } from './MediaPickerCard';

interface StemCardProps {
  title: string;
  subtitle: string;
  url: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  duration: number;
  accentColor: string;
  icon: 'mic' | 'musical-notes';
  actionLabel: string;
  onAction: () => void;
}

function StemCard({
  title,
  subtitle,
  url,
  filename,
  mimeType,
  sizeBytes,
  duration,
  accentColor,
  icon,
  actionLabel,
  onAction,
}: StemCardProps) {
  const player = useAudioPlayer(url, { updateInterval: 250 });
  const status = useAudioPlayerStatus(player);
  const [saving, setSaving] = useState(false);

  const total = status.duration || duration || 1;
  const pct = Math.min(100, ((status.currentTime || 0) / total) * 100);

  const togglePlay = () => {
    if (status.playing) {
      player.pause();
    } else {
      if (status.currentTime >= total - 0.25) player.seekTo(0);
      player.play();
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await saveOrShareFile(url, filename, mimeType);
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={[styles.stemCard, { borderColor: `${accentColor}55` }]}>
      <View style={styles.stemHeader}>
        <View style={[styles.stemIcon, { backgroundColor: `${accentColor}22` }]}>
          <Ionicons name={icon} size={18} color={accentColor} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.stemTitle}>{title}</Text>
          <Text style={styles.stemMeta}>
            {subtitle} • {formatSeconds(duration)} • {formatBytes(sizeBytes)}
          </Text>
        </View>
      </View>

      <View style={styles.playRow}>
        <Pressable
          onPress={togglePlay}
          style={[styles.playCircle, { backgroundColor: accentColor }]}
        >
          <Ionicons
            name={status.playing ? 'pause' : 'play'}
            size={18}
            color="#090B12"
            style={!status.playing ? { marginLeft: 2 } : undefined}
          />
        </Pressable>
        <View style={{ flex: 1 }}>
          <View style={styles.barBg}>
            <View
              style={[styles.barFill, { width: `${pct}%`, backgroundColor: accentColor }]}
            />
          </View>
          <View style={styles.timeRow}>
            <Text style={styles.timeText}>{formatSeconds(status.currentTime)}</Text>
            <Text style={styles.timeText}>{formatSeconds(total)}</Text>
          </View>
        </View>
      </View>

      <View style={styles.stemActions}>
        <Pressable onPress={handleSave} disabled={saving} style={styles.saveBtn}>
          {saving ? (
            <ActivityIndicator size="small" color={COLORS.text} />
          ) : (
            <Ionicons name="download-outline" size={16} color={COLORS.text} />
          )}
          <Text style={styles.saveBtnText}>Tải / Chia sẻ</Text>
        </Pressable>

        <Pressable
          onPress={() => {
            if (status.playing) player.pause();
            onAction();
          }}
          style={[styles.useBtn, { backgroundColor: accentColor }]}
        >
          <Text style={styles.useBtnText}>{actionLabel}</Text>
        </Pressable>
      </View>
    </View>
  );
}

interface VocalSeparatorPanelProps {
  serverUrl: string;
  aiCapabilities?: AiCapabilities;
  onUseVocal: (vocal: SelectedMedia) => void;
  onUseBeatForRecord: (beat: SelectedMedia) => void;
}

export function VocalSeparatorPanel({
  serverUrl,
  aiCapabilities,
  onUseVocal,
  onUseBeatForRecord,
}: VocalSeparatorPanelProps) {
  const [source, setSource] = useState<SelectedMedia | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<SeparateResponse | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const engineLabel =
    aiCapabilities?.vocalSeparation === 'demucs'
      ? 'AI Demucs (Chất lượng cao nhất)'
      : 'Smart Studio DSP (Tức thì, không cần cài AI)';

  const handleSeparate = async () => {
    if (!source) {
      setErrorMsg('Hãy chọn bài hát hoặc video cần tách giọng / beat trước.');
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    setResult(null);
    try {
      const res = await requestSeparate({
        serverUrl,
        media: source,
        outputFormat: 'mp3',
      });
      setResult(res);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Lỗi tách giọng / beat.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.engineBadge}>
        <Ionicons
          name={aiCapabilities?.vocalSeparation === 'demucs' ? 'sparkles' : 'flash'}
          size={15}
          color={COLORS.cyan}
        />
        <Text style={styles.engineText}>Bộ tách hiện tại: {engineLabel}</Text>
      </View>

      <MediaPickerCard
        title="Chọn bài hát gốc hoặc Video karaoke"
        subtitle="Tách thành 2 file riêng: Giọng hát (Vocal) và Nhạc nền (Beat)."
        media={source}
        acceptMode="video-or-audio"
        accentColor={COLORS.accent}
        onSelect={(m) => {
          setSource(m);
          setResult(null);
          setErrorMsg(null);
        }}
        onClear={() => {
          setSource(null);
          setResult(null);
        }}
      />

      {errorMsg ? (
        <View style={styles.errBox}>
          <Ionicons name="alert-circle" size={17} color={COLORS.danger} />
          <Text style={styles.errText}>{errorMsg}</Text>
        </View>
      ) : null}

      <Pressable
        onPress={handleSeparate}
        disabled={loading || !source}
        style={({ pressed }) => [
          styles.sepBtn,
          (loading || !source) && { opacity: 0.6 },
          pressed && { opacity: 0.85 },
        ]}
      >
        {loading ? (
          <ActivityIndicator size="small" color="#FFFFFF" />
        ) : (
          <Ionicons name="git-branch-outline" size={18} color="#FFFFFF" />
        )}
        <Text style={styles.sepBtnText}>
          {loading ? 'Đang tách Giọng & Beat...' : 'Tách Giọng & Beat ngay'}
        </Text>
      </Pressable>

      {result ? (
        <View style={styles.resultsWrap}>
          <Text style={styles.resultsTitle}>
            Kết quả tách ({result.engine === 'demucs' ? 'AI Demucs' : 'Smart DSP'})
          </Text>

          <StemCard
            title="Giọng hát (Vocal)"
            subtitle="Đã lọc nhạc nền"
            url={result.vocalUrl}
            filename={result.vocalFilename}
            mimeType={result.mimeType}
            sizeBytes={result.vocalSizeBytes}
            duration={result.duration}
            accentColor={COLORS.primaryLight}
            icon="mic"
            actionLabel="Đưa vào Studio"
            onAction={() =>
              onUseVocal({
                uri: result.vocalUrl,
                name: result.vocalFilename,
                mimeType: result.mimeType,
                size: result.vocalSizeBytes,
                isVideo: false,
                durationSec: result.duration,
              })
            }
          />

          <StemCard
            title="Nhạc nền / Beat (Instrumental)"
            subtitle="Đã triệt tiêu giọng giữa"
            url={result.beatUrl}
            filename={result.beatFilename}
            mimeType={result.mimeType}
            sizeBytes={result.beatSizeBytes}
            duration={result.duration}
            accentColor={COLORS.cyan}
            icon="musical-notes"
            actionLabel="Dùng để Thu âm"
            onAction={() =>
              onUseBeatForRecord({
                uri: result.beatUrl,
                name: result.beatFilename,
                mimeType: result.mimeType,
                size: result.beatSizeBytes,
                isVideo: false,
                durationSec: result.duration,
              })
            }
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 16,
  },
  engineBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: 'rgba(56, 189, 248, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.3)',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 11,
    marginBottom: 12,
  },
  engineText: {
    color: '#BAE6FD',
    fontSize: 12.5,
    fontWeight: '600',
  },
  errBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(239, 68, 68, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.35)',
    padding: 11,
    borderRadius: 11,
    marginBottom: 12,
  },
  errText: {
    flex: 1,
    color: '#FCA5A5',
    fontSize: 12.5,
  },
  sepBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.accent,
    paddingVertical: 13,
    borderRadius: 12,
  },
  sepBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  resultsWrap: {
    marginTop: 16,
  },
  resultsTitle: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 10,
  },
  stemCard: {
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: 14,
    borderWidth: 1.5,
    padding: 13,
    marginBottom: 12,
  },
  stemHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 10,
  },
  stemIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stemTitle: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '700',
  },
  stemMeta: {
    color: COLORS.textSecondary,
    fontSize: 11.5,
    marginTop: 1,
  },
  playRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 11,
  },
  playCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  barBg: {
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.surfaceHover,
    overflow: 'hidden',
    marginBottom: 4,
  },
  barFill: {
    height: '100%',
    borderRadius: 3,
  },
  timeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  timeText: {
    color: COLORS.textMuted,
    fontSize: 11,
  },
  stemActions: {
    flexDirection: 'row',
    gap: 8,
  },
  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  saveBtnText: {
    color: COLORS.text,
    fontSize: 12.5,
    fontWeight: '600',
  },
  useBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: 10,
  },
  useBtnText: {
    color: '#090B12',
    fontSize: 12.5,
    fontWeight: '800',
  },
});
