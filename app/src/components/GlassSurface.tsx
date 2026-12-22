import React from 'react';
import { Platform, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { COLORS, SQUIRCLE } from '../constants/theme';

export type GlassVariant = 'card' | 'pill' | 'sheet' | 'bar';

interface GlassSurfaceProps {
  children: React.ReactNode;
  intensity?: number;
  strong?: boolean;
  variant?: GlassVariant;
  specular?: boolean;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
}

/**
 * Vật liệu Soft Glass / Liquid Glass phong cách iOS 26:
 * - Lớp mờ backdrop blur (iOS/Android/Web)
 * - Lớp nền trong suốt dịu mắt + vệt phản quang kính mảnh phía trên (specular sheen)
 * - Viền sáng tinh tế tạo cảm giác kính lỏng nổi khối
 */
export function GlassSurface({
  children,
  intensity = 65,
  strong = false,
  variant = 'bar',
  specular = true,
  style,
  contentStyle,
}: GlassSurfaceProps) {
  const bgOverlay = strong
    ? COLORS.glassStrong
    : variant === 'pill'
      ? 'rgba(20, 26, 40, 0.66)'
      : variant === 'card'
        ? COLORS.glassCard
        : COLORS.glass;

  const specularColors: [string, string, string] =
    variant === 'pill'
      ? ['rgba(255, 255, 255, 0.16)', 'rgba(255, 255, 255, 0.03)', 'rgba(255, 255, 255, 0)']
      : ['rgba(255, 255, 255, 0.10)', 'rgba(255, 255, 255, 0.02)', 'rgba(255, 255, 255, 0)'];

  if (Platform.OS === 'web') {
    return (
      <View
        style={[
          styles.base,
          {
            backgroundColor: bgOverlay,
            // @ts-ignore web-only CSS property
            backdropFilter: strong
              ? 'blur(32px) saturate(190%)'
              : 'blur(26px) saturate(185%)',
            WebkitBackdropFilter: strong
              ? 'blur(32px) saturate(190%)'
              : 'blur(26px) saturate(185%)',
          },
          style,
        ]}
      >
        {specular ? (
          <LinearGradient
            colors={specularColors}
            locations={[0, 0.45, 1]}
            style={StyleSheet.absoluteFill}
            pointerEvents="none"
          />
        ) : null}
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
      {specular ? (
        <LinearGradient
          colors={specularColors}
          locations={[0, 0.45, 1]}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
      ) : null}
      <View style={contentStyle}>{children}</View>
    </View>
  );
}

/**
 * Thẻ Soft Glass siêu nhẹ (không gọi BlurView lặp lại) dùng bên trong ScrollView
 * để cuộn mượt 60/120fps trên mọi điện thoại Android.
 */
export function SoftGlassCard({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.softCard, style]}>
      <LinearGradient
        colors={['rgba(255, 255, 255, 0.08)', 'rgba(255, 255, 255, 0.015)', 'rgba(255, 255, 255, 0)']}
        locations={[0, 0.4, 1]}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    overflow: 'hidden',
    ...SQUIRCLE,
  },
  softCard: {
    backgroundColor: COLORS.glassCard,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: COLORS.hairline,
    borderTopColor: 'rgba(255, 255, 255, 0.17)',
    overflow: 'hidden',
    ...SQUIRCLE,
  },
});
