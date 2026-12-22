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
import { GlassSurface } from './GlassSurface';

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

const AMBIENT_BARS = [
  0.22, 0.35, 0.5, 0.4, 0.65, 0.8, 0.55, 0.42, 0.72, 0.9, 0.6, 0.38,
  0.52, 0.78, 0.94, 0.68, 0.46, 0.74, 0.85, 0.58, 0.36, 0.62, 0.7, 0.44,
  0.3, 0.48, 0.34, 0.2,
];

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

function InstantAbToggle({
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
  const videoHeight = width >= 600 ? 280 : 230;

  // Empty state: Pro Studio Hero
  if (!media) {
    return (
      <View style={styles.emptyStage}>
        <View style={styles.ambientBg} pointerEvents="none">
          {AMBIENT_BARS.map((h, i) => (
            <View
              key={i}
              style={[styles.ambientBar, { height: `${Math.round(h * 74)}%` }]}
            />
          ))}
        </View>

        <View style={styles.emptyContent}>
          <View style={styles.heroIconWrap}>
            <Ionicons name="radio-outline" size={28} color={COLORS.accent} />
          </View>
          <Text style={styles.emptyTitle}>Studio Chỉnh Giọng Realtime</Text>
          <Text style={styles.emptySub}>
            Xem trọn vẹn video & chỉnh hiệu ứng tức thì — không giới hạn 15 giây
          </Text>

          <View style={styles.emptyActions}>
            <Pressable
              onPress={onPickMedia}
              style={({ pressed }) => [styles.emptyPrimaryBtn, pressed && { opacity: 0.85 }]}
            >
              <Ionicons name="folder-open-outline" size={19} color="#FFFFFF" />
              <Text style={styles.emptyPrimaryText}>Chọn Video / Nhạc</Text>
            </Pressable>

            <Pressable
              onPress={onPickVideo}
              style={({ pressed }) => [styles.emptySecondaryBtn, pressed && { opacity: 0.82 }]}
            >
              <Ionicons name="images-outline" size={19} color={COLORS.label} />
              <Text style={styles.emptySecondaryText}>Thư viện</Text>
            </Pressable>

            <Pressable
              onPress={onGoRecord}
              style={({ pressed }) => [styles.emptySecondaryBtn, pressed && { opacity: 0.82 }]}
            >
              <Ionicons name="mic-outline" size={19} color={COLORS.recordRed} />
              <Text style={styles.emptySecondaryText}>Thu Âm</Text>
            </Pressable>
          </View>
        </View>
      </View>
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
      <Text style={styles.statusTextLive}>REALTIME</Text>
    </View>
  ) : null;

  // Video Preview Stage (full-length playback with floating Apple HIG glass overlays)
  if (media.isVideo) {
    return (
      <View style={[styles.videoStage, { height: videoHeight }]}>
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
            <Ionicons name="videocam-off-outline" size={32} color={COLORS.labelSecondary} />
            <Text style={styles.fallbackTitle}>Định dạng hình ảnh hiếm</Text>
            <Text style={styles.fallbackSub}>
              Âm thanh vẫn chỉnh realtime bình thường. Khi xuất MP4 sẽ tự chuyển sang chuẩn H.264 tương thích mọi máy.
            </Text>
          </View>
        )}

        {/* Tap overlay for Play / Pause */}
        <Pressable
          onPress={onTogglePlay}
          accessibilityLabel={isPlaying ? 'Tạm dừng video' : 'Phát video'}
          style={styles.tapOverlay}
        >
          {!isPlaying ? (
            <View style={styles.centerPlayCircle}>
              <Ionicons
                name="play"
                size={28}
                color="#FFFFFF"
                style={{ marginLeft: 3 }}
              />
            </View>
          ) : null}
        </Pressable>

        {/* Floating Top Glass Bar */}
        <View style={styles.topOverlayRow} pointerEvents="box-none">
          <GlassSurface intensity={65} style={styles.topInfoGlass} contentStyle={styles.topInfoContent}>
            <Ionicons name="videocam-outline" size={14} color={COLORS.accent} />
            <Text style={styles.overlayFileName} numberOfLines={1}>
              {media.name}
            </Text>
            {statusBadge}
          </GlassSurface>

          <View style={styles.overlayActionRow}>
            <Pressable
              onPress={onPickMedia}
              accessibilityLabel="Đổi file khác"
              style={({ pressed }) => [styles.overlayIconBtn, pressed && { opacity: 0.72 }]}
            >
              <Ionicons name="folder-open-outline" size={18} color="#FFFFFF" />
            </Pressable>
            <Pressable
              onPress={onClearMedia}
              accessibilityLabel="Xóa file đang chọn"
              style={({ pressed }) => [styles.overlayIconBtn, pressed && { opacity: 0.72 }]}
            >
              <Ionicons name="close" size={20} color="#FFFFFF" />
            </Pressable>
          </View>
        </View>

        {/* Floating Bottom Glass Bar: Stereo VU + 0ms A/B Switch */}
        <View style={styles.bottomOverlayRow} pointerEvents="box-none">
          <GlassSurface intensity={60} style={styles.vuGlass} contentStyle={styles.vuGlassContent}>
            <StereoVuMeter peakL={peakL} peakR={peakR} />
          </GlassSurface>

          <GlassSurface intensity={70} style={styles.abGlass}>
            <InstantAbToggle mode={monitorMode} onChange={onChangeMonitorMode} />
          </GlassSurface>
        </View>
      </View>
    );
  }

  // Audio-only Monitor Card (sleek compact studio deck)
  return (
    <View style={styles.audioStage}>
      <View style={styles.audioTopRow}>
        <View style={styles.audioIconCircle}>
          <Ionicons name="musical-notes-outline" size={22} color={COLORS.accent} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.audioFileName} numberOfLines={1}>
            {media.name}
          </Text>
          <View style={styles.audioMetaRow}>
            {statusBadge || (
              <Text style={styles.audioSub}>Chỉnh hiệu ứng trực tiếp toàn bài</Text>
            )}
          </View>
        </View>

        <View style={styles.audioActions}>
          <Pressable
            onPress={onPickMedia}
            accessibilityLabel="Đổi file khác"
            style={({ pressed }) => [styles.stageIconBtn, pressed && { opacity: 0.75 }]}
          >
            <Ionicons name="folder-open-outline" size={18} color={COLORS.label} />
          </Pressable>
          <Pressable
            onPress={onClearMedia}
            accessibilityLabel="Xóa file đang chọn"
            style={({ pressed }) => [styles.stageIconBtn, pressed && { opacity: 0.75 }]}
          >
            <Ionicons name="close" size={20} color={COLORS.labelSecondary} />
          </Pressable>
        </View>
      </View>

      <View style={styles.audioBottomRow}>
        <View style={{ flex: 1 }}>
          <StereoVuMeter peakL={peakL} peakR={peakR} />
        </View>
        <InstantAbToggle mode={monitorMode} onChange={onChangeMonitorMode} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  emptyStage: {
    backgroundColor: COLORS.stage,
    borderRadius: RADIUS.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.hairline,
    minHeight: 236,
    overflow: 'hidden',
    position: 'relative',
    justifyContent: 'center',
    ...SQUIRCLE,
  },
  ambientBg: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    opacity: 0.16,
  },
  ambientBar: {
    width: 3,
    borderRadius: 2,
    backgroundColor: COLORS.accent,
  },
  emptyContent: {
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 24,
  },
  heroIconWrap: {
    width: 54,
    height: 54,
    borderRadius: 16,
    backgroundColor: COLORS.accentSoft,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.accentBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
    ...SQUIRCLE,
  },
  emptyTitle: {
    ...TYPE.title2,
    color: COLORS.label,
    textAlign: 'center',
    marginBottom: 6,
  },
  emptySub: {
    ...TYPE.subheadline,
    color: COLORS.labelSecondary,
    textAlign: 'center',
    marginBottom: 20,
    maxWidth: 340,
  },
  emptyActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: TOUCH.gap,
  },
  emptyPrimaryBtn: {
    minHeight: TOUCH.minSize,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 18,
    borderRadius: RADIUS.control,
    backgroundColor: COLORS.accentFill,
    ...SQUIRCLE,
  },
  emptyPrimaryText: {
    ...TYPE.subheadline,
    color: '#FFFFFF',
    fontWeight: '600',
  },
  emptySecondaryBtn: {
    minHeight: TOUCH.minSize,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 16,
    borderRadius: RADIUS.control,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.hairlineStrong,
    ...SQUIRCLE,
  },
  emptySecondaryText: {
    ...TYPE.subheadline,
    color: COLORS.label,
    fontWeight: '600',
  },

  // Video stage
  videoStage: {
    width: '100%',
    borderRadius: RADIUS.card,
    backgroundColor: '#000000',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.hairlineStrong,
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
    backgroundColor: COLORS.stage,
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
    top: 52,
    bottom: 52,
    left: 0,
    right: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerPlayCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: 'rgba(10, 132, 255, 0.88)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  topOverlayRow: {
    position: 'absolute',
    top: 8,
    left: 8,
    right: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  topInfoGlass: {
    flexShrink: 1,
    borderRadius: RADIUS.control,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.14)',
    ...SQUIRCLE,
  },
  topInfoContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 10,
    minHeight: 36,
  },
  overlayFileName: {
    ...TYPE.caption,
    color: '#FFFFFF',
    fontWeight: '600',
    flexShrink: 1,
    maxWidth: 150,
  },
  overlayActionRow: {
    flexDirection: 'row',
    gap: 8,
  },
  overlayIconBtn: {
    width: TOUCH.minSize,
    height: TOUCH.minSize,
    borderRadius: RADIUS.control,
    backgroundColor: 'rgba(18, 18, 22, 0.68)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
    ...SQUIRCLE,
  },
  bottomOverlayRow: {
    position: 'absolute',
    bottom: 8,
    left: 8,
    right: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  vuGlass: {
    flex: 1,
    maxWidth: 180,
    borderRadius: RADIUS.control,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.14)',
    ...SQUIRCLE,
  },
  vuGlassContent: {
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  abGlass: {
    borderRadius: RADIUS.control,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.16)',
    ...SQUIRCLE,
  },

  // Audio-only stage
  audioStage: {
    backgroundColor: COLORS.stage,
    borderRadius: RADIUS.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.hairline,
    padding: 14,
    gap: 14,
    ...SQUIRCLE,
  },
  audioTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  audioIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: COLORS.accentSoft,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.accentBorder,
    alignItems: 'center',
    justifyContent: 'center',
    ...SQUIRCLE,
  },
  audioFileName: {
    ...TYPE.subheadline,
    color: COLORS.label,
    fontWeight: '600',
  },
  audioMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  audioSub: {
    ...TYPE.caption,
    color: COLORS.labelSecondary,
  },
  audioActions: {
    flexDirection: 'row',
    gap: 8,
  },
  stageIconBtn: {
    width: TOUCH.minSize,
    height: TOUCH.minSize,
    borderRadius: RADIUS.control,
    backgroundColor: COLORS.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.hairline,
    alignItems: 'center',
    justifyContent: 'center',
    ...SQUIRCLE,
  },
  audioBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },

  // Status badges
  statusPillLive: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: 'rgba(48, 209, 88, 0.16)',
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
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: COLORS.accentSoft,
  },
  statusTextBusy: {
    ...TYPE.micro,
    color: COLORS.accent,
    fontWeight: '600',
  },

  // Stereo VU meter
  vuWrap: {
    gap: 5,
  },
  vuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  vuLabel: {
    ...TYPE.micro,
    ...TYPE.mono,
    color: COLORS.labelSecondary,
    width: 10,
  },
  vuTrack: {
    flex: 1,
    height: 5,
    borderRadius: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    overflow: 'hidden',
  },
  vuFill: {
    height: '100%',
    borderRadius: 3,
  },

  // Instant A/B toggle
  abTrack: {
    flexDirection: 'row',
    padding: 3,
    gap: 4,
    backgroundColor: 'rgba(18, 18, 22, 0.55)',
    borderRadius: RADIUS.control,
    ...SQUIRCLE,
  },
  abBtn: {
    minWidth: 58,
    minHeight: 36,
    paddingHorizontal: 10,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    ...SQUIRCLE,
  },
  abBtnBeforeActive: {
    backgroundColor: COLORS.surfaceElevated,
  },
  abBtnAfterActive: {
    backgroundColor: COLORS.accentFill,
  },
  abText: {
    ...TYPE.caption,
    color: COLORS.labelSecondary,
    fontWeight: '700',
  },
  abTextActive: {
    color: '#FFFFFF',
  },
});
