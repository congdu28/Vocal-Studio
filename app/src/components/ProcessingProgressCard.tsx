import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADIUS, SQUIRCLE, TOUCH, TYPE } from '../constants/theme';
import { ProcessingProgress } from '../types/studio';

interface ProcessingProgressCardProps {
  progress: ProcessingProgress | null;
  fallbackLabel?: string;
  onCancel?: (() => void) | null;
  compact?: boolean;
}

/**
 * Thanh tiến trình FFmpeg thật (0% -> 100%, tốc độ 2.4x) kèm nút Hủy chuẩn Apple HIG.
 */
export function ProcessingProgressCard({
  progress,
  fallbackLabel = 'Đang xử lý...',
  onCancel,
  compact = false,
}: ProcessingProgressCardProps) {
  const pct = Math.max(0, Math.min(100, progress?.percent ?? 0));
  const speed = progress?.speed ?? 0;
  const stage = progress?.stage || fallbackLabel;

  return (
    <View style={[styles.card, compact && styles.cardCompact]}>
      <View style={styles.topRow}>
        <View style={styles.labelWrap}>
          <Text style={styles.stageText} numberOfLines={1}>
            {stage}
          </Text>
          <View style={styles.statsRow}>
            <Text style={styles.pctMono}>{`${pct}%`}</Text>
            {speed > 0.05 ? (
              <Text style={styles.speedMono}>{`${speed.toFixed(1)}x`}</Text>
            ) : null}
          </View>
        </View>

        {onCancel ? (
          <Pressable
            onPress={onCancel}
            accessibilityLabel="Hủy xử lý"
            style={({ pressed }) => [styles.cancelBtn, pressed && { opacity: 0.75 }]}
          >
            <Ionicons name="close-circle-outline" size={18} color={COLORS.dangerText} />
            <Text style={styles.cancelText}>Hủy</Text>
          </Pressable>
        ) : null}
      </View>

      <View style={styles.track}>
        <View style={[styles.fill, { width: `${Math.max(4, pct)}%` }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.hairlineStrong,
    padding: 12,
    marginBottom: 14,
    ...SQUIRCLE,
  },
  cardCompact: {
    marginBottom: 12,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 10,
  },
  labelWrap: {
    flex: 1,
    gap: 2,
  },
  stageText: {
    ...TYPE.footnote,
    color: COLORS.label,
    fontWeight: '600',
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  pctMono: {
    ...TYPE.caption,
    ...TYPE.mono,
    color: COLORS.accent,
    fontWeight: '700',
  },
  speedMono: {
    ...TYPE.caption,
    ...TYPE.mono,
    color: COLORS.labelSecondary,
  },
  cancelBtn: {
    minHeight: TOUCH.minSize,
    minWidth: 74,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 12,
    borderRadius: RADIUS.control,
    backgroundColor: COLORS.recordRedSoft,
    ...SQUIRCLE,
  },
  cancelText: {
    ...TYPE.footnote,
    color: '#FFB4AE',
    fontWeight: '600',
  },
  track: {
    height: 5,
    borderRadius: 3,
    backgroundColor: '#3A3A3C',
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 3,
    backgroundColor: COLORS.accent,
  },
});
