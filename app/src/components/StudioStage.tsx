import React, { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  PanResponder,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { VideoPlayer, VideoView } from 'expo-video';
import { COLORS, RADIUS, SQUIRCLE, TOUCH, TYPE } from '../constants/theme';
import {
  buildWebCssFilter,
  formatSpeed,
  getAspectRatioNumeric,
  getNativeTintOverlay,
  hasActiveColorEdits,
  hasActiveTextLayers,
  hexToRgba,
} from '../constants/videoEdit';
import { SelectedMedia, VideoEditParams, VideoTextLayer } from '../types/studio';
import { RealtimeMonitorMode } from '../audio/realtimeDspSource';
import { GlassSurface, SoftGlassCard } from './GlassSurface';

interface StudioStageProps {
  media: SelectedMedia | null;
  videoPlayer: VideoPlayer | null;
  videoError: boolean;
  videoParams?: VideoEditParams;
  sourceAspectRatio?: number | null;
  currentTimeSec?: number;
  selectedTextLayerId?: string | null;
  framePreviewUri?: string | null;
  framePreviewLoading?: boolean;
  isPlaying: boolean;
  isReady: boolean;
  preparing: boolean;
  preparingLabel?: string;
  monitorMode: RealtimeMonitorMode;
  peakL: number;
  peakR: number;
  onTogglePlay: () => void;
  onChangeMonitorMode: (mode: RealtimeMonitorMode) => void;
  onSelectTextLayer?: (id: string | null) => void;
  onMoveTextLayer?: (id: string, x: number, y: number, commit?: boolean) => void;
  onRequestFramePreview?: () => void;
  onDismissFramePreview?: () => void;
  onPickMedia: () => void;
  onPickVideo: () => void;
  onGoRecord: () => void;
  onClearMedia: () => void;
}

interface DraggableTextOverlayProps {
  layer: VideoTextLayer;
  boxWidth: number;
  boxHeight: number;
  selected: boolean;
  isPlaying: boolean;
  onSelect?: (id: string) => void;
  onMove?: (id: string, x: number, y: number, commit?: boolean) => void;
}

function DraggableTextOverlay({
  layer,
  boxWidth,
  boxHeight,
  selected,
  isPlaying,
  onSelect,
  onMove,
}: DraggableTextOverlayProps) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const layerRef = useRef(layer);
  layerRef.current = layer;
  const boxRef = useRef({ width: boxWidth, height: boxHeight });
  boxRef.current = { width: boxWidth, height: boxHeight };
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;
  const onMoveRef = useRef(onMove);
  onMoveRef.current = onMove;
  const startPosRef = useRef({ x: layer.x, y: layer.y });

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        startPosRef.current = { x: layerRef.current.x, y: layerRef.current.y };
        onSelectRef.current?.(layerRef.current.id);
      },
      onPanResponderMove: (_evt, gesture) => {
        const bw = Math.max(1, boxRef.current.width);
        const bh = Math.max(1, boxRef.current.height);
        const nx = Math.max(0.08, Math.min(0.92, startPosRef.current.x + gesture.dx / bw));
        const ny = Math.max(0.08, Math.min(0.92, startPosRef.current.y + gesture.dy / bh));
        onMoveRef.current?.(layerRef.current.id, nx, ny, false);
      },
      onPanResponderRelease: (_evt, gesture) => {
        const bw = Math.max(1, boxRef.current.width);
        const bh = Math.max(1, boxRef.current.height);
        const nx = Math.max(0.08, Math.min(0.92, startPosRef.current.x + gesture.dx / bw));
        const ny = Math.max(0.08, Math.min(0.92, startPosRef.current.y + gesture.dy / bh));
        if (Math.abs(gesture.dx) > 1 || Math.abs(gesture.dy) > 1) {
          onMoveRef.current?.(layerRef.current.id, nx, ny, true);
        }
      },
    })
  ).current;

  const shortScale = Math.min(boxWidth, boxHeight) / 720;
  const fontSize = Math.max(10, Math.round((layer.fontSize || 48) * shortScale));
  const hasBgBox = Boolean(layer.bgColor) && (layer.bgOpacity || 0) > 0;
  const padH = hasBgBox ? Math.max(5, Math.round(fontSize * 0.28)) : 4;
  const padV = hasBgBox ? Math.max(3, Math.round(fontSize * 0.14)) : 2;
  const left = layer.x * boxWidth - size.width / 2;
  const top = layer.y * boxHeight - size.height / 2;

  return (
    <View
      {...panResponder.panHandlers}
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        if (Math.abs(width - size.width) > 0.5 || Math.abs(height - size.height) > 0.5) {
          setSize({ width, height });
        }
      }}
      style={[
        styles.textOverlayWrap,
        {
          left: size.width > 0 ? left : boxWidth * layer.x,
          top: size.height > 0 ? top : boxHeight * layer.y,
          maxWidth: Math.max(80, boxWidth - 16),
          paddingHorizontal: padH,
          paddingVertical: padV,
          backgroundColor: hasBgBox && layer.bgColor ? hexToRgba(layer.bgColor, layer.bgOpacity) : 'transparent',
          borderRadius: hasBgBox ? 6 : 4,
          borderWidth: selected && !isPlaying ? 1 : 0,
          borderColor: COLORS.accent,
          borderStyle: 'dashed',
          opacity: size.width > 0 ? 1 : 0,
        },
      ]}
    >
      <Text
        style={[
          styles.textOverlayLabel,
          {
            fontSize,
            lineHeight: Math.round(fontSize * 1.18),
            color: layer.color || '#FFFFFF',
            fontWeight: layer.bold ? '700' : '400',
            fontStyle: layer.italic ? 'italic' : 'normal',
            textShadowColor: layer.outlineWidth > 0 ? layer.outlineColor || '#000000' : 'transparent',
            textShadowRadius: layer.outlineWidth > 0 ? Math.max(2, layer.outlineWidth * 1.2) : 0,
            textShadowOffset: { width: 0, height: 1 },
          },
        ]}
      >
        {layer.text}
      </Text>
    </View>
  );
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
  videoParams,
  sourceAspectRatio,
  currentTimeSec = 0,
  selectedTextLayerId = null,
  framePreviewUri,
  framePreviewLoading,
  isPlaying,
  isReady,
  preparing,
  preparingLabel,
  monitorMode,
  peakL,
  peakR,
  onTogglePlay,
  onChangeMonitorMode,
  onSelectTextLayer,
  onMoveTextLayer,
  onRequestFramePreview,
  onDismissFramePreview,
  onPickMedia,
  onPickVideo,
  onGoRecord,
  onClearMedia,
}: StudioStageProps) {
  const { width } = useWindowDimensions();
  const stageOuterHeight = width >= 600 ? 320 : 276;
  const maxBoxWidth = Math.min(width - 52, 650);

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
    const activeRatioId = videoParams?.aspectRatio || 'original';
    const isCustomRatio = activeRatioId !== 'original';
    const fitMode = videoParams?.fitMode || 'crop';
    const targetRatio =
      getAspectRatioNumeric(activeRatioId) ||
      (sourceAspectRatio && sourceAspectRatio > 0 ? sourceAspectRatio : 16 / 9);

    let boxWidth = maxBoxWidth;
    let boxHeight = Math.round(boxWidth / targetRatio);
    if (boxHeight > stageOuterHeight) {
      boxHeight = stageOuterHeight;
      boxWidth = Math.round(boxHeight * targetRatio);
    }

    const contentFit = isCustomRatio && fitMode === 'crop' ? 'cover' : 'contain';
    const speed = videoParams?.speed ?? 1;
    const hasSpeedBadge = Math.abs(speed - 1) >= 0.01;
    const hasColor = videoParams ? hasActiveColorEdits(videoParams) : false;
    const hasText = videoParams ? hasActiveTextLayers(videoParams) : false;
    const showTrueColorBtn =
      Platform.OS !== 'web' &&
      !videoError &&
      Boolean(onRequestFramePreview) &&
      (hasColor || hasText || (isCustomRatio && fitMode === 'blur'));

    const webCssFilter =
      Platform.OS === 'web' && videoParams ? buildWebCssFilter(videoParams) : 'none';
    const nativeTint =
      Platform.OS !== 'web' && videoParams ? getNativeTintOverlay(videoParams) : null;

    const visibleTextLayers =
      !framePreviewUri && videoParams?.textLayers
        ? videoParams.textLayers.filter((l) => {
            if (!l.text || !l.text.trim()) return false;
            const inTime =
              currentTimeSec >= l.startSec &&
              (l.endSec <= l.startSec || currentTimeSec <= l.endSec);
            return inTime || (!isPlaying && l.id === selectedTextLayerId);
          })
        : [];

    return (
      <View style={styles.stageWrap}>
        {headerStrip}

        <View style={[styles.videoFrame, { height: stageOuterHeight }]}>
          {/* Background tap surface for outer letterbox bars */}
          <Pressable
            onPress={onTogglePlay}
            accessibilityLabel={isPlaying ? 'Tạm dừng video' : 'Phát video'}
            style={StyleSheet.absoluteFill}
          />

          {/* Aspect-ratio-accurate inner preview box */}
          <View
            style={[
              styles.aspectBox,
              {
                width: boxWidth,
                height: boxHeight,
                borderColor: isCustomRatio ? 'rgba(255, 255, 255, 0.24)' : 'transparent',
                borderWidth: isCustomRatio ? 1 : 0,
              },
            ]}
          >
            {isCustomRatio && fitMode === 'blur' ? (
              <LinearGradient
                colors={['#0E1A30', '#1B2D4E', '#0A1324']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={StyleSheet.absoluteFill}
              />
            ) : null}

            {videoPlayer && !videoError ? (
              <View
                style={[
                  StyleSheet.absoluteFill,
                  Platform.OS === 'web' && webCssFilter !== 'none'
                    ? ({ filter: webCssFilter } as any)
                    : null,
                ]}
              >
                <VideoView
                  player={videoPlayer}
                  style={styles.videoView}
                  nativeControls={false}
                  contentFit={contentFit}
                  playsInline
                  {...(Platform.OS === 'android' ? { surfaceType: 'textureView' as const } : {})}
                />
              </View>
            ) : (
              <View style={styles.videoFallback}>
                <Ionicons name="videocam-off-outline" size={30} color={COLORS.labelSecondary} />
                <Text style={styles.fallbackTitle}>Định dạng hình ảnh hiếm</Text>
                <Text style={styles.fallbackSub}>
                  Âm thanh vẫn chỉnh realtime mượt mà. Khi xuất MP4 sẽ tự chuyển sang H.264.
                </Text>
              </View>
            )}

            {/* Lightweight Native Tint / Brightness / Vignette approximation */}
            {!framePreviewUri && nativeTint ? (
              <>
                {nativeTint.color ? (
                  <View
                    pointerEvents="none"
                    style={[StyleSheet.absoluteFill, { backgroundColor: nativeTint.color }]}
                  />
                ) : null}
                {nativeTint.brightnessOverlay ? (
                  <View
                    pointerEvents="none"
                    style={[
                      StyleSheet.absoluteFill,
                      { backgroundColor: nativeTint.brightnessOverlay },
                    ]}
                  />
                ) : null}
                {nativeTint.vignetteOpacity > 0 ? (
                  <View
                    pointerEvents="none"
                    style={[
                      StyleSheet.absoluteFill,
                      {
                        borderWidth: Math.round(14 + nativeTint.vignetteOpacity * 22),
                        borderColor: `rgba(0, 0, 0, ${nativeTint.vignetteOpacity})`,
                      },
                    ]}
                  />
                ) : null}
              </>
            ) : null}

            {/* Tap-to-play surface sits BEHIND draggable text layers so dragging text works effortlessly */}
            <Pressable
              onPress={onTogglePlay}
              accessibilityLabel={isPlaying ? 'Tạm dừng video' : 'Phát video'}
              style={styles.tapOverlay}
            >
              {!isPlaying && !framePreviewUri && visibleTextLayers.length === 0 ? (
                <GlassSurface intensity={60} variant="pill" style={styles.centerPlayGlass}>
                  <Ionicons name="play" size={26} color="#FFFFFF" style={{ marginLeft: 3 }} />
                </GlassSurface>
              ) : null}
            </Pressable>

            {/* Draggable WYSIWYG Text Overlays */}
            {visibleTextLayers.map((layer) => (
              <DraggableTextOverlay
                key={layer.id}
                layer={layer}
                boxWidth={boxWidth}
                boxHeight={boxHeight}
                selected={layer.id === selectedTextLayerId}
                isPlaying={isPlaying}
                onSelect={(id) => onSelectTextLayer?.(id)}
                onMove={onMoveTextLayer}
              />
            ))}

            {/* Pixel-accurate FFmpeg Frame Preview Overlay (includes libass text) */}
            {framePreviewUri ? (
              <View style={StyleSheet.absoluteFill}>
                <Image
                  source={{ uri: framePreviewUri }}
                  style={StyleSheet.absoluteFill}
                  resizeMode="contain"
                />
                <View style={styles.trueColorBanner}>
                  <Text style={styles.trueColorBannerText}>Màu & Chữ thật FFmpeg</Text>
                  {onDismissFramePreview ? (
                    <Pressable
                      onPress={onDismissFramePreview}
                      hitSlop={8}
                      accessibilityLabel="Đóng ảnh xem trước"
                    >
                      <Ionicons name="close-circle" size={16} color="#FFFFFF" />
                    </Pressable>
                  ) : null}
                </View>
              </View>
            ) : null}
          </View>

          {/* Compact top-left status chips for active ratio / speed */}
          {isCustomRatio || hasSpeedBadge ? (
            <View style={styles.topLeftBadges} pointerEvents="none">
              {isCustomRatio ? (
                <GlassSurface intensity={60} variant="pill" style={styles.infoBadge}>
                  <Text style={styles.infoBadgeText}>{activeRatioId}</Text>
                </GlassSurface>
              ) : null}
              {hasSpeedBadge ? (
                <GlassSurface intensity={60} variant="pill" style={styles.infoBadge}>
                  <Text style={styles.infoBadgeText}>{formatSpeed(speed)}</Text>
                </GlassSurface>
              ) : null}
            </View>
          ) : null}

          {/* Native 1-tap True Color / libass Frame button at bottom-left */}
          {showTrueColorBtn ? (
            <View style={styles.bottomLeftAction} pointerEvents="box-none">
              <Pressable
                onPress={onRequestFramePreview}
                disabled={framePreviewLoading}
                style={({ pressed }) => [pressed && { opacity: 0.78 }]}
              >
                <GlassSurface intensity={65} variant="pill" style={styles.trueColorBtn}>
                  {framePreviewLoading ? (
                    <ActivityIndicator size="small" color={COLORS.accent} />
                  ) : (
                    <Ionicons name="color-wand-outline" size={15} color={COLORS.accent} />
                  )}
                  <Text style={styles.trueColorBtnText}>Màu thật</Text>
                </GlassSurface>
              </Pressable>
            </View>
          ) : null}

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
    alignItems: 'center',
    justifyContent: 'center',
    ...SQUIRCLE,
  },
  aspectBox: {
    backgroundColor: '#000000',
    overflow: 'hidden',
    position: 'relative',
    borderRadius: 8,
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
  textOverlayWrap: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 8,
  },
  textOverlayLabel: {
    textAlign: 'center',
  },
  topLeftBadges: {
    position: 'absolute',
    top: 10,
    left: 10,
    flexDirection: 'row',
    gap: 6,
  },
  infoBadge: {
    borderRadius: RADIUS.pill,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.22)',
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  infoBadgeText: {
    ...TYPE.micro,
    ...TYPE.mono,
    color: COLORS.label,
    fontWeight: '700',
  },
  trueColorBanner: {
    position: 'absolute',
    top: 8,
    right: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.pill,
    backgroundColor: 'rgba(10, 14, 24, 0.78)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.accentBorder,
  },
  trueColorBannerText: {
    ...TYPE.micro,
    color: '#FFFFFF',
    fontWeight: '600',
  },
  tapOverlay: {
    position: 'absolute',
    top: 0,
    bottom: 0,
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
  bottomLeftAction: {
    position: 'absolute',
    bottom: 10,
    left: 10,
  },
  trueColorBtn: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 13,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
  },
  trueColorBtnText: {
    ...TYPE.caption,
    color: COLORS.label,
    fontWeight: '600',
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
