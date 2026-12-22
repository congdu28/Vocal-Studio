import React, { useRef, useState } from 'react';
import {
  LayoutChangeEvent,
  PanResponder,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { COLORS, RADIUS, SQUIRCLE, TOUCH, TYPE } from '../constants/theme';

interface StudioSliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  hint?: string;
  accentColor?: string;
  formatValue?: (val: number) => string;
  onChange: (val: number) => void;
  onChangeComplete?: (val: number) => void;
}

/**
 * Thanh trượt chuẩn Apple HIG:
 * - Track mảnh 4pt, núm tròn 22pt nằm trong vùng chạm tối thiểu 44pt
 * - Hiển thị giá trị SF Mono cố định cạnh nhãn + bong bóng nổi ngay trên núm khi kéo
 * - Không dùng màu sặc sỡ; mặc định dùng duy nhất màu nhấn Accent Blue (#0A84FF)
 */
export function StudioSlider({
  label,
  value,
  min,
  max,
  step = 1,
  unit = '',
  hint,
  accentColor = COLORS.accent,
  formatValue,
  onChange,
  onChangeComplete,
}: StudioSliderProps) {
  const [trackWidth, setTrackWidth] = useState(0);
  const [dragging, setDragging] = useState(false);

  const trackWidthRef = useRef(0);
  const valueRef = useRef(value);
  valueRef.current = value;
  const startValRef = useRef(value);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const onCompleteRef = useRef(onChangeComplete);
  onCompleteRef.current = onChangeComplete;

  const clampAndStep = (raw: number) => {
    const clamped = Math.max(min, Math.min(max, raw));
    const stepped = Math.round((clamped - min) / step) * step + min;
    return Math.max(min, Math.min(max, Number(stepped.toFixed(2))));
  };

  const ratio = max > min ? Math.max(0, Math.min(1, (value - min) / (max - min))) : 0;

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (evt) => {
        setDragging(true);
        const width = trackWidthRef.current;
        if (width > 0) {
          const pct = Math.max(0, Math.min(1, evt.nativeEvent.locationX / width));
          const initial = clampAndStep(min + pct * (max - min));
          startValRef.current = initial;
          valueRef.current = initial;
          onChangeRef.current(initial);
        } else {
          startValRef.current = valueRef.current;
        }
      },
      onPanResponderMove: (_evt, gestureState) => {
        const width = trackWidthRef.current;
        if (width <= 0) return;
        const deltaRatio = gestureState.dx / width;
        const nextVal = clampAndStep(startValRef.current + deltaRatio * (max - min));
        valueRef.current = nextVal;
        onChangeRef.current(nextVal);
      },
      onPanResponderRelease: () => {
        setDragging(false);
        onCompleteRef.current?.(valueRef.current);
      },
      onPanResponderTerminate: () => {
        setDragging(false);
        onCompleteRef.current?.(valueRef.current);
      },
    })
  ).current;

  const handleLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    trackWidthRef.current = w;
    setTrackWidth(w);
  };

  const displayVal = formatValue ? formatValue(value) : `${value}${unit}`;
  const thumbSize = 22;
  const thumbLeft =
    trackWidth > 0
      ? Math.max(0, Math.min(trackWidth - thumbSize, ratio * (trackWidth - thumbSize)))
      : 0;
  const pillLeft =
    trackWidth > 0
      ? Math.max(0, Math.min(trackWidth - 76, thumbLeft + thumbSize / 2 - 38))
      : 0;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.labelWrap}>
          <Text style={styles.label}>{label}</Text>
          {hint ? <Text style={styles.hint}>{hint}</Text> : null}
        </View>
        <Text style={[styles.valueMono, dragging && { color: accentColor }]}>
          {displayVal}
        </Text>
      </View>

      <View
        style={styles.touchArea}
        onLayout={handleLayout}
        {...panResponder.panHandlers}
      >
        {/* Floating live value pill while dragging */}
        {dragging && trackWidth > 0 ? (
          <View
            pointerEvents="none"
            style={[styles.floatingPill, { left: pillLeft }]}
          >
            <Text style={styles.floatingPillText}>{displayVal}</Text>
          </View>
        ) : null}

        <View style={styles.trackBg} pointerEvents="none">
          <View
            style={[
              styles.trackFill,
              {
                width: `${ratio * 100}%`,
                backgroundColor: accentColor,
              },
            ]}
          />
        </View>

        {trackWidth > 0 ? (
          <View
            pointerEvents="none"
            style={[
              styles.thumb,
              {
                left: thumbLeft,
                transform: [{ scale: dragging ? 1.12 : 1 }],
              },
            ]}
          />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 10,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 12,
  },
  labelWrap: {
    flex: 1,
  },
  label: {
    ...TYPE.subheadline,
    color: COLORS.label,
    fontWeight: '500',
  },
  hint: {
    ...TYPE.caption,
    color: COLORS.labelTertiary,
    marginTop: 2,
  },
  valueMono: {
    ...TYPE.subheadline,
    ...TYPE.mono,
    color: COLORS.labelSecondary,
    minWidth: 68,
    textAlign: 'right',
    fontWeight: '600',
  },
  touchArea: {
    height: TOUCH.minSize,
    justifyContent: 'center',
    position: 'relative',
  },
  trackBg: {
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    overflow: 'hidden',
  },
  trackFill: {
    height: '100%',
    borderRadius: 3,
  },
  thumb: {
    position: 'absolute',
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    top: 10,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.8)',
    shadowColor: '#0A84FF',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.35,
    shadowRadius: 6,
    elevation: 5,
  },
  floatingPill: {
    position: 'absolute',
    top: -30,
    width: 78,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.glassStrong,
    borderWidth: 1,
    borderColor: COLORS.specularTop,
    alignItems: 'center',
    zIndex: 10,
    ...SQUIRCLE,
  },
  floatingPillText: {
    ...TYPE.caption,
    ...TYPE.mono,
    color: COLORS.label,
    fontWeight: '700',
  },
});
