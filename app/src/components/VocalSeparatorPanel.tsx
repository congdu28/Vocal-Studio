import React, { useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { COLORS, RADIUS, SQUIRCLE, TOUCH, TYPE } from '../constants/theme';
import {
  AiCapabilities,
  EngineMode,
  ProcessingProgress,
  SelectedMedia,
  SeparateResponse,
} from '../types/studio';
import { isCancelledError, requestSeparate, saveOrShareFile } from '../services/api';
import { formatBytes, formatSeconds } from '../utils/format';
import { MediaPickerCard } from './MediaPickerCard';
import { ProcessingProgressCard } from './ProcessingProgressCard';

interface StemCardProps {
  title: string;
  subtitle: string;
  url: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  duration: number;
  icon: 'mic-outline' | 'musical-notes-outline';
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
    <View style={styles.stemCard}>
      <View style={styles.stemHeader}>
        <View style={styles.stemIcon}>
          <Ionicons name={icon} size={20} color={COLORS.accent} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.stemTitle}>{title}</Text>
          <Text style={styles.stemMeta}>
            {subtitle} · {formatSeconds(duration)} · {formatBytes(sizeBytes)}
          </Text>
        </View>
      </View>

      <View style={styles.playRow}>
        <Pressable onPress={togglePlay} style={styles.playCircle}>
          <Ionicons
            name={status.playing ? 'pause' : 'play'}
            size={18}
            color="#FFFFFF"
            style={!status.playing ? { marginLeft: 2 } : undefined}
          />
        </Pressable>
        <View style={{ flex: 1 }}>
          <View style={styles.barBg}>
            <View style={[styles.barFill, { width: `${pct}%` }]} />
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
            <ActivityIndicator size="small" color={COLORS.label} />
          ) : (
            <Ionicons name="download-outline" size={18} color={COLORS.label} />
          )}
          <Text style={styles.saveBtnText}>Tải về</Text>
        </Pressable>

        <Pressable
          onPress={() => {
            if (status.playing) player.pause();
            onAction();
          }}
          style={styles.useBtn}
        >
          <Text style={styles.useBtnText}>{actionLabel}</Text>
        </Pressable>
      </View>
    </View>
  );
}

interface VocalSeparatorPanelProps {
  engineMode: EngineMode;
  serverUrl: string;
  aiCapabilities?: AiCapabilities;
  onUseVocal: (vocal: SelectedMedia) => void;
  onUseBeatForRecord: (beat: SelectedMedia) => void;
}

export function VocalSeparatorPanel({
  engineMode,
  serverUrl,
  aiCapabilities,
  onUseVocal,
  onUseBeatForRecord,
}: VocalSeparatorPanelProps) {
  const [source, setSource] = useState<SelectedMedia | null>(null);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState<ProcessingProgress | null>(null);
  const cancelRef = useRef<(() => void) | null>(null);
  const [result, setResult] = useState<SeparateResponse | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const engineLabel =
    engineMode === 'local'
      ? 'Offline DSP (Trên máy)'
      : aiCapabilities?.vocalSeparation === 'demucs'
        ? 'AI Demucs'
        : 'Smart Studio DSP';

  const handleSeparate = async () => {
    if (!source) {
      setErrorMsg('Hãy chọn bài hát hoặc video cần tách.');
      return;
    }
    setLoading(true);
    setProgress({ fraction: 0, percent: 0, speed: 0, stage: 'Đang chuẩn bị tách giọng...' });
    setErrorMsg(null);
    setResult(null);
    cancelRef.current = null;
    try {
      const res = await requestSeparate({
        engineMode,
        serverUrl,
        media: source,
        outputFormat: 'mp3',
        onProgress: setProgress,
        onCancelReady: (fn) => {
          cancelRef.current = fn;
        },
      });
      setResult(res);
    } catch (err: any) {
      if (!isCancelledError(err)) {
        setErrorMsg(err?.message || 'Lỗi tách giọng / beat.');
      }
    } finally {
      cancelRef.current = null;
      setProgress(null);
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.titleRow}>
        <Text style={styles.pageTitle}>Tách Giọng AI</Text>
        <View style={styles.enginePill}>
          <Text style={styles.engineText}>{engineLabel}</Text>
        </View>
      </View>
      <Text style={styles.pageSub}>
        Tách riêng giọng hát (Vocal) và nhạc nền (Beat) từ bất kỳ bài hát hay video nào.
      </Text>

      <MediaPickerCard
        title="File bài hát hoặc Video gốc"
        subtitle="Hỗ trợ MP4, MOV, MP3, M4A, WAV."
        media={source}
        acceptMode="video-or-audio"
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
          <Ionicons name="alert-circle-outline" size={18} color={COLORS.dangerText} />
          <Text style={styles.errText}>{errorMsg}</Text>
        </View>
      ) : null}

      {loading ? (
        <ProcessingProgressCard
          progress={progress}
          fallbackLabel="Đang tách Giọng & Beat..."
          onCancel={() => cancelRef.current?.()}
        />
      ) : (
        <Pressable
          onPress={handleSeparate}
          disabled={!source}
          style={({ pressed }) => [
            styles.sepBtn,
            !source && { opacity: 0.5 },
            pressed && { opacity: 0.85 },
          ]}
        >
          <Ionicons name="git-branch-outline" size={20} color="#FFFFFF" />
          <Text style={styles.sepBtnText}>Tách Giọng & Beat</Text>
        </Pressable>
      )}

      {result ? (
        <View style={styles.resultsWrap}>
          <StemCard
            title="Giọng hát (Vocal)"
            subtitle="Đã lọc nhạc nền"
            url={result.vocalUrl}
            filename={result.vocalFilename}
            mimeType={result.mimeType}
            sizeBytes={result.vocalSizeBytes}
            duration={result.duration}
            icon="mic-outline"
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
            title="Nhạc nền (Beat)"
            subtitle="Đã tách giọng giữa"
            url={result.beatUrl}
            filename={result.beatFilename}
            mimeType={result.mimeType}
            sizeBytes={result.beatSizeBytes}
            duration={result.duration}
            icon="musical-notes-outline"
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
    paddingTop: 4,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
    gap: 12,
  },
  pageTitle: {
    ...TYPE.title2,
    color: COLORS.label,
  },
  enginePill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.control,
    backgroundColor: COLORS.accentSoft,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.accentBorder,
    ...SQUIRCLE,
  },
  engineText: {
    ...TYPE.caption,
    ...TYPE.mono,
    color: COLORS.accent,
    fontWeight: '600',
  },
  pageSub: {
    ...TYPE.subheadline,
    color: COLORS.labelSecondary,
    marginBottom: 16,
  },
  errBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.recordRedSoft,
    padding: 12,
    borderRadius: RADIUS.control,
    marginBottom: 12,
    ...SQUIRCLE,
  },
  errText: {
    ...TYPE.footnote,
    color: '#FFB4AE',
    flex: 1,
  },
  sepBtn: {
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.accentFill,
    borderRadius: RADIUS.pill,
    shadowColor: '#0A84FF',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 5,
  },
  sepBtnText: {
    ...TYPE.headline,
    color: '#FFFFFF',
  },
  resultsWrap: {
    marginTop: 18,
  },
  stemCard: {
    backgroundColor: COLORS.glassCard,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    borderColor: COLORS.hairline,
    borderTopColor: 'rgba(255, 255, 255, 0.17)',
    padding: 16,
    marginBottom: 14,
    ...SQUIRCLE,
  },
  stemHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
  },
  stemIcon: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.control,
    backgroundColor: COLORS.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
    ...SQUIRCLE,
  },
  stemTitle: {
    ...TYPE.headline,
    color: COLORS.label,
  },
  stemMeta: {
    ...TYPE.caption,
    ...TYPE.mono,
    color: COLORS.labelSecondary,
    marginTop: 2,
  },
  playRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
  },
  playCircle: {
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
  stemActions: {
    flexDirection: 'row',
    gap: TOUCH.gap,
  },
  saveBtn: {
    minHeight: TOUCH.minSize,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 16,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.glassPill,
    borderWidth: 1,
    borderColor: COLORS.hairline,
  },
  saveBtnText: {
    ...TYPE.subheadline,
    color: COLORS.label,
    fontWeight: '600',
  },
  useBtn: {
    flex: 1,
    minHeight: TOUCH.minSize,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.accentFill,
  },
  useBtnText: {
    ...TYPE.subheadline,
    color: '#FFFFFF',
    fontWeight: '600',
  },
});
