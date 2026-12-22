import React, { useRef, useState } from 'react';
import {
  LayoutChangeEvent,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { COLORS } from '../constants/theme';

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
}

export function StudioSlider({
  label,
  value,
  min,
  max,
  step = 1,
  unit = '',
  hint,
  accentColor = COLORS.primary,
  formatValue,
  onChange,
}: StudioSliderProps) {
  const [trackWidth, setTrackWidth] = useState(0);
  const trackWidthRef = useRef(0);
  const valueRef = useRef(value);
  valueRef.current = value;
  const startValRef = useRef(value);

  const clampAndStep = (raw: number) => {
    const clamped = Math.max(min, Math.min(max, raw));
    const stepped = Math.round((clamped - min) / step) * step + min;
    return Math.max(min, Math.min(max, Number(stepped.toFixed(2))));
  };

  const ratio = max > min ? Math.max(0, Math.min(1, (value - min) / (max - min))) : 0;

  const updateFromX = (locationX: number) => {
    const width = trackWidthRef.current;
    if (width <= 0) return;
    const pct = Math.max(0, Math.min(1, locationX / width));
    onChange(clampAndStep(min + pct * (max - min)));
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (evt) => {
        const width = trackWidthRef.current;
        if (width > 0) {
          const pct = Math.max(0, Math.min(1, evt.nativeEvent.locationX / width));
          const initial = clampAndStep(min + pct * (max - min));
          startValRef.current = initial;
          onChange(initial);
        } else {
          startValRef.current = valueRef.current;
        }
      },
      onPanResponderMove: (_evt, gestureState) => {
        const width = trackWidthRef.current;
        if (width <= 0) return;
        const deltaRatio = gestureState.dx / width;
        const nextVal = startValRef.current + deltaRatio * (max - min);
        onChange(clampAndStep(nextVal));
      },
    })
  ).current;

  const handleLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    trackWidthRef.current = w;
    setTrackWidth(w);
  };

  const displayVal = formatValue ? formatValue(value) : `${value}${unit}`;
  const thumbLeft = trackWidth > 0 ? Math.max(0, Math.min(trackWidth - 18, ratio * trackWidth - 9)) : 0;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.labelWrap}>
          <Text style={styles.label}>{label}</Text>
          {hint ? <Text style={styles.hint}>{hint}</Text> : null}
        </View>
        <View style={styles.controlsRight}>
          <Pressable
            onPress={() => onChange(clampAndStep(value - step))}
            style={({ pressed }) => [styles.nudgeBtn, pressed && styles.nudgeBtnPressed]}
            hitSlop={6}
          >
            <Text style={styles.nudgeText}>−</Text>
          </Pressable>
          <Text style={[styles.valueText, { color: accentColor }]}>{displayVal}</Text>
          <Pressable
            onPress={() => onChange(clampAndStep(value + step))}
            style={({ pressed }) => [styles.nudgeBtn, pressed && styles.nudgeBtnPressed]}
            hitSlop={6}
          >
            <Text style={styles.nudgeText}>+</Text>
          </Pressable>
        </View>
      </View>

      <View
        style={styles.trackTouchArea}
        onLayout={handleLayout}
        {...panResponder.panHandlers}
      >
        <View style={styles.trackBg}>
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
                borderColor: accentColor,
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
    marginBottom: 14,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  labelWrap: {
    flex: 1,
    paddingRight: 8,
  },
  label: {
    color: COLORS.text,
    fontSize: 13.5,
    fontWeight: '600',
  },
  hint: {
    color: COLORS.textMuted,
    fontSize: 11,
    marginTop: 1,
  },
  controlsRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  nudgeBtn: {
    width: 24,
    height: 24,
    borderRadius: 6,
    backgroundColor: COLORS.surfaceHover,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nudgeBtnPressed: {
    opacity: 0.7,
  },
  nudgeText: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '700',
    lineHeight: 16,
  },
  valueText: {
    fontSize: 12.5,
    fontWeight: '700',
    minWidth: 52,
    textAlign: 'center',
  },
  trackTouchArea: {
    height: 28,
    justifyContent: 'center',
    position: 'relative',
  },
  trackBg: {
    height: 6,
    borderRadius: 3,
    backgroundColor: '#232A40',
    overflow: 'hidden',
  },
  trackFill: {
    height: '100%',
    borderRadius: 3,
  },
  thumb: {
    position: 'absolute',
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#FFFFFF',
    borderWidth: 3,
    top: 5,
  },
});
