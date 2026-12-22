import React from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { VideoPlayer, VideoView } from 'expo-video';
import { COLORS, RADIUS, SQUIRCLE, TOUCH, TYPE } from '../constants/theme';
import { SelectedMedia } from '../types/studio';
import { RealtimeMonitorMode } from '../audio/realtimeDspSource';
import { GlassSurface, SoftGlassCard } from './GlassSurface';

interface StudioStageProps {
  media: SelectedMedia | null;
  videoPlayer: VideoPlayer | null;
  videoError: boolean;
  isPlaying: boolean;
  isReady: boolean;
  preparing: boolean;
  preparingLabel?: string;
  monitorMode: RealtimeMonitorMode;
  peakL: number;
  peakR: number;
  onTogglePlay: () => void;
  onChangeMonitorMode: (mode: RealtimeMonitorMode) => void;
  onPickMedia: () => void;
  onPickVideo: () => void;
  onGoRecord: () => void;
  onClearMedia: () => void;
}

function StereoVuMeter({ peakL, peakR }: { peakL: number; peakR: number }) {
  const pctL = Math.max(4, Math.min(100, Math.round(peakL * 100)));
  const pctR = Math.max(4, Math.min(100, Math.round(peakR * 100)));
  const colorL = peakL > 0.88 ? COLORS.recordRed : peakL > 0.68 ? COLORS.warning : COLORS.success;
  const colorR = peakR > 0.88 ? COLORS.recordRed : peakR > 0.68 ? COLORS.warning : COLORS.success;

  return (
    <View style={styles.vuWrap}>
      <View style={styles.vuRow}>
        <Text style={styles.vuLabel}>L</Text>
        <View style={styles.vuTrack}>
          <View style={[styles.vuFill, { width: `${pctL}%`, backgroundColor: colorL }]} />
        </View>
      </View>
      <View style={styles.vuRow}>
        <Text style={styles.vuLabel}>R</Text>
        <View style={styles.vuTrack}>
          <View style={[styles.vuFill, { width: `${pctR}%`, backgroundColor: colorR }]} />
        </View>
      </View>
    </View>
  );
}

function InstantAbPill({
  mode,
  onChange,
}: {
  mode: RealtimeMonitorMode;
  onChange: (m: RealtimeMonitorMode) => void;
}) {
  return (
    <View style={styles.abTrack}>
      <Pressable
        onPress={() => onChange('before')}
        style={[styles.abBtn, mode === 'before' && styles.abBtnBeforeActive]}
      >
        <Text style={[styles.abText, mode === 'before' && styles.abTextActive]}>
          Gốc
        </Text>
      </Pressable>
      <Pressable
        onPress={() => onChange('after')}
        style={[styles.abBtn, mode === 'after' && styles.abBtnAfterActive]}
      >
        <Text style={[styles.abText, mode === 'after' && styles.abTextActive]}>
          Studio
        </Text>
      </Pressable>
    </View>
  );
}

export function StudioStage({
  media,
  videoPlayer,
  videoError,
  isPlaying,
  isReady,
  preparing,
  preparingLabel,
  monitorMode,
  peakL,
  peakR,
  onTogglePlay,
  onChangeMonitorMode,
  onPickMedia,
  onPickVideo,
  onGoRecord,
  onClearMedia,
}: StudioStageProps) {
  const { width } = useWindowDimensions();
  const videoHeight = width >= 600 ? 270 : 224;

  // Zen Empty State — spacious, calm, zero clutter
  if (!media) {
    return (
      <SoftGlassCard style={styles.emptyCard}>
        <View style={styles.heroIconWrap}>
          <Ionicons name="sparkles-outline" size={30} color={COLORS.accent} />
        </View>
        <Text style={styles.emptyTitle}>Vocal Studio</Text>
        <Text style={styles.emptySub}>
          Xem trọn vẹn video & chỉnh giọng chuẩn phòng thu ngay lập tức
        </Text>

        <Pressable
          onPress={onPickMedia}
          style={({ pressed }) => [styles.emptyPrimaryBtn, pressed && { opacity: 0.86 }]}
        >
          <Ionicons name="add-circle-outline" size={20} color="#FFFFFF" />
          <Text style={styles.emptyPrimaryText}>Chọn Video hoặc Nhạc</Text>
        </Pressable>

        <View style={styles.emptySecondaryRow}>
          <Pressable
            onPress={onPickVideo}
            style={({ pressed }) => [styles.emptySecondaryBtn, pressed && { opacity: 0.78 }]}
          >
            <Ionicons name="images-outline" size={18} color={COLORS.label} />
            <Text style={styles.emptySecondaryText}>Thư viện</Text>
          </Pressable>

          <Pressable
            onPress={onGoRecord}
            style={({ pressed }) => [styles.emptySecondaryBtn, pressed && { opacity: 0.78 }]}
          >
            <Ionicons name="mic-outline" size={18} color={COLORS.recordRed} />
            <Text style={styles.emptySecondaryText}>Thu Âm</Text>
          </Pressable>
        </View>
      </SoftGlassCard>
    );
  }

  const statusBadge = preparing ? (
    <View style={styles.statusPillBusy}>
      <ActivityIndicator size="small" color={COLORS.accent} />
      <Text style={styles.statusTextBusy} numberOfLines={1}>
        {preparingLabel || 'Đang nạp...'}
      </Text>
    </View>
  ) : isReady ? (
    <View style={styles.statusPillLive}>
      <View style={styles.liveDot} />
      <Text style={styles.statusTextLive}>LIVE</Text>
    </View>
  ) : null;

  // Header strip sits cleanly ABOVE the video / audio monitor (zero clutter blocking faces)
  const headerStrip = (
    <View style={styles.headerStrip}>
      <View style={styles.titleCluster}>
        <Ionicons
          name={media.isVideo ? 'videocam-outline' : 'musical-notes-outline'}
          size={17}
          color={COLORS.accent}
        />
        <Text style={styles.fileName} numberOfLines={1}>
          {media.name}
        </Text>
        {statusBadge}
      </View>

      <View style={styles.headerActions}>
        <Pressable
          onPress={onPickMedia}
          accessibilityLabel="Đổi file khác"
          style={({ pressed }) => [styles.glassIconBtn, pressed && { opacity: 0.72 }]}
        >
          <Ionicons name="folder-open-outline" size={18} color={COLORS.label} />
        </Pressable>
        <Pressable
          onPress={onClearMedia}
          accessibilityLabel="Xóa file đang chọn"
          style={({ pressed }) => [styles.glassIconBtn, pressed && { opacity: 0.72 }]}
        >
          <Ionicons name="close" size={19} color={COLORS.labelSecondary} />
        </Pressable>
      </View>
    </View>
  );

  if (media.isVideo) {
    return (
      <View style={styles.stageWrap}>
        {headerStrip}

        <View style={[styles.videoFrame, { height: videoHeight }]}>
          {videoPlayer && !videoError ? (
            <VideoView
              player={videoPlayer}
              style={styles.videoView}
              nativeControls={false}
              contentFit="contain"
              playsInline
              {...(Platform.OS === 'android' ? { surfaceType: 'textureView' as const } : {})}
            />
          ) : (
            <View style={styles.videoFallback}>
              <Ionicons name="videocam-off-outline" size={30} color={COLORS.labelSecondary} />
              <Text style={styles.fallbackTitle}>Định dạng hình ảnh hiếm</Text>
              <Text style={styles.fallbackSub}>
                Âm thanh vẫn chỉnh realtime mượt mà. Khi xuất MP4 sẽ tự chuyển sang H.264.
              </Text>
            </View>
          )}

          {/* Clean tap-to-play surface */}
          <Pressable
            onPress={onTogglePlay}
            accessibilityLabel={isPlaying ? 'Tạm dừng video' : 'Phát video'}
            style={styles.tapOverlay}
          >
            {!isPlaying ? (
              <GlassSurface intensity={60} variant="pill" style={styles.centerPlayGlass}>
                <Ionicons name="play" size={26} color="#FFFFFF" style={{ marginLeft: 3 }} />
              </GlassSurface>
            ) : null}
          </Pressable>

          {/* Single floating Liquid Glass A/B pill at bottom-right */}
          <View style={styles.bottomRightAb} pointerEvents="box-none">
            <GlassSurface intensity={65} variant="pill" style={styles.abGlass}>
              <InstantAbPill mode={monitorMode} onChange={onChangeMonitorMode} />
            </GlassSurface>
          </View>
        </View>
      </View>
    );
  }

  // Audio-only minimal monitor strip
  return (
    <View style={styles.stageWrap}>
      {headerStrip}
      <View style={styles.audioRow}>
        <View style={{ flex: 1 }}>
          <StereoVuMeter peakL={peakL} peakR={peakR} />
        </View>
        <InstantAbPill mode={monitorMode} onChange={onChangeMonitorMode} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  emptyCard: {
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingVertical: 38,
    marginTop: 18,
  },
  heroIconWrap: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: COLORS.accentSoft,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  emptyTitle: {
    ...TYPE.title2,
    fontSize: 25,
    color: COLORS.label,
    textAlign: 'center',
    marginBottom: 8,
  },
  emptySub: {
    ...TYPE.subheadline,
    color: COLORS.labelSecondary,
    textAlign: 'center',
    maxWidth: 300,
    lineHeight: 22,
    marginBottom: 26,
  },
  emptyPrimaryBtn: {
    minHeight: 50,
    minWidth: 228,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 24,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.accentFill,
    marginBottom: 14,
    shadowColor: '#0A84FF',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 14,
    elevation: 6,
  },
  emptyPrimaryText: {
    ...TYPE.callout,
    color: '#FFFFFF',
    fontWeight: '600',
  },
  emptySecondaryRow: {
    flexDirection: 'row',
    gap: TOUCH.gap,
  },
  emptySecondaryBtn: {
    minHeight: TOUCH.minSize,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 18,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.glassPill,
    borderWidth: 1,
    borderColor: COLORS.hairline,
    borderTopColor: 'rgba(255, 255, 255, 0.16)',
  },
  emptySecondaryText: {
    ...TYPE.subheadline,
    color: COLORS.label,
    fontWeight: '500',
  },

  // Integrated stage content (sits inside parent SoftGlassCard)
  stageWrap: {
    paddingHorizontal: 12,
    paddingTop: 10,
    paddingBottom: 8,
  },
  headerStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 10,
  },
  titleCluster: {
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
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  glassIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.glassPill,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  videoFrame: {
    width: '100%',
    borderRadius: 16,
    backgroundColor: '#000000',
    overflow: 'hidden',
    position: 'relative',
    ...SQUIRCLE,
  },
  videoView: {
    width: '100%',
    height: '100%',
  },
  videoFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    gap: 6,
    backgroundColor: 'rgba(10, 14, 24, 0.9)',
  },
  fallbackTitle: {
    ...TYPE.subheadline,
    color: COLORS.label,
    fontWeight: '600',
  },
  fallbackSub: {
    ...TYPE.caption,
    color: COLORS.labelSecondary,
    textAlign: 'center',
    lineHeight: 17,
  },
  tapOverlay: {
    position: 'absolute',
    top: 0,
    bottom: 52,
    left: 0,
    right: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerPlayGlass: {
    width: 58,
    height: 58,
    borderRadius: 29,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.28)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomRightAb: {
    position: 'absolute',
    bottom: 10,
    right: 10,
  },
  abGlass: {
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
  },

  audioRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 4,
    paddingVertical: 6,
  },

  statusPillLive: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.successSoft,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.success,
  },
  statusTextLive: {
    ...TYPE.micro,
    ...TYPE.mono,
    color: COLORS.success,
    fontWeight: '700',
  },
  statusPillBusy: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.accentSoft,
  },
  statusTextBusy: {
    ...TYPE.micro,
    color: COLORS.accent,
    fontWeight: '600',
    maxWidth: 110,
  },

  vuWrap: {
    gap: 6,
  },
  vuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  vuLabel: {
    ...TYPE.micro,
    ...TYPE.mono,
    color: COLORS.labelTertiary,
    width: 10,
  },
  vuTrack: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.10)',
    overflow: 'hidden',
  },
  vuFill: {
    height: '100%',
    borderRadius: 3,
  },

  abTrack: {
    flexDirection: 'row',
    padding: 3,
    gap: 4,
    backgroundColor: 'rgba(10, 14, 24, 0.45)',
    borderRadius: RADIUS.pill,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.hairline,
  },
  abBtn: {
    minWidth: 56,
    minHeight: 34,
    paddingHorizontal: 12,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  abBtnBeforeActive: {
    backgroundColor: COLORS.glassPillActive,
  },
  abBtnAfterActive: {
    backgroundColor: COLORS.accentFill,
  },
  abText: {
    ...TYPE.caption,
    color: COLORS.labelSecondary,
    fontWeight: '600',
  },
  abTextActive: {
    color: '#FFFFFF',
  },
});
