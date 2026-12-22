import React from 'react';
import { Platform, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { BlurView } from 'expo-blur';
import { COLORS, SQUIRCLE } from '../constants/theme';

interface GlassSurfaceProps {
  children: React.ReactNode;
  intensity?: number;
  strong?: boolean;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
}

/**
 * Vật liệu kính mờ (Translucent / Blur) chuẩn Apple HIG.
 * - Native (iOS / Android): BlurView của expo-blur với tint systemChromeMaterialDark.
 * - Web: CSS backdropFilter blur(24px) saturate(180%).
 */
export function GlassSurface({
  children,
  intensity = 65,
  strong = false,
  style,
  contentStyle,
}: GlassSurfaceProps) {
  const bgOverlay = strong ? COLORS.glassStrong : COLORS.glass;

  if (Platform.OS === 'web') {
    return (
      <View
        style={[
          styles.base,
          {
            backgroundColor: bgOverlay,
            // @ts-ignore web-only CSS property
            backdropFilter: 'blur(24px) saturate(180%)',
            WebkitBackdropFilter: 'blur(24px) saturate(180%)',
          },
          style,
        ]}
      >
        <View style={contentStyle}>{children}</View>
      </View>
    );
  }

  return (
    <View style={[styles.base, style]}>
      <BlurView
        intensity={intensity}
        tint="systemChromeMaterialDark"
        blurMethod={Platform.OS === 'android' ? 'dimezisBlurViewSdk31Plus' : undefined}
        style={StyleSheet.absoluteFill}
      />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: bgOverlay }]} />
      <View style={contentStyle}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    overflow: 'hidden',
    ...SQUIRCLE,
  },
});
