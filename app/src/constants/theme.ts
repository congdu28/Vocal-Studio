import { Platform, ViewStyle } from 'react-native';

/**
 * Apple Human Interface Guidelines (HIG) Dark Mode tokens
 * - Soft dark neutral surfaces (no neon clutter)
 * - Single primary accent color: Apple System Blue (#0A84FF / #0071E3)
 * - Semantic red reserved solely for active Recording state / destructive alerts
 * - Contrast ratios >= 4.5:1 for all interactive labels and body copy
 */
export const COLORS = {
  // Surfaces
  bg: '#000000',
  stage: '#0F0F12',
  surface: '#1C1C1E',
  surfaceElevated: '#2C2C2E',
  surfacePressed: '#3A3A3C',
  glass: 'rgba(28, 28, 30, 0.72)',
  glassStrong: 'rgba(22, 22, 24, 0.86)',
  hairline: 'rgba(255, 255, 255, 0.12)',
  hairlineStrong: 'rgba(255, 255, 255, 0.2)',

  // Labels (high contrast on #000000 / #1C1C1E)
  label: '#FFFFFF',
  labelSecondary: '#AEAEB2',
  labelTertiary: '#98989F',
  labelMuted: '#787880',

  // Single Primary Accent Color (Apple System Blue)
  accent: '#0A84FF',       // Text, active icons, waveform active bars, slider fill (contrast > 4.7:1 on dark)
  accentFill: '#0071E3',   // Solid primary buttons with white text (contrast > 4.6:1)
  accentSoft: 'rgba(10, 132, 255, 0.16)',
  accentBorder: 'rgba(10, 132, 255, 0.5)',

  // Waveform neutral
  waveInactive: '#48484A',

  // Semantic (used strictly where meaning demands)
  recordRed: '#FF453A',
  recordRedSoft: 'rgba(255, 69, 58, 0.18)',
  dangerText: '#FF6961',
  success: '#30D158',
  successSoft: 'rgba(48, 209, 88, 0.16)',
  warning: '#FFD60A',
  warningSoft: 'rgba(255, 214, 10, 0.14)',

  // Backward-compatible aliases (all mapped cleanly to HIG system neutrals/accent)
  border: 'rgba(255, 255, 255, 0.12)',
  borderStrong: 'rgba(255, 255, 255, 0.2)',
  text: '#FFFFFF',
  textSecondary: '#AEAEB2',
  textMuted: '#98989F',
  primary: '#0071E3',
  primaryLight: '#0A84FF',
  cyan: '#0A84FF',
  danger: '#FF453A',
  surfaceHover: '#3A3A3C',
};

export const FONTS = {
  sans: Platform.select({
    ios: 'System',
    web: '-apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro Display", "Segoe UI", Roboto, sans-serif',
    default: 'sans-serif',
  }),
  mono: Platform.select({
    ios: 'Menlo',
    web: '"SF Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
    default: 'monospace',
  }),
};

/**
 * Apple HIG Type Scale
 * Body standard: 17pt. Caption minimum: 11pt.
 */
export const TYPE = {
  title2: { fontFamily: FONTS.sans, fontSize: 22, fontWeight: '700' as const, lineHeight: 28 },
  headline: { fontFamily: FONTS.sans, fontSize: 17, fontWeight: '600' as const, lineHeight: 22 },
  body: { fontFamily: FONTS.sans, fontSize: 17, fontWeight: '400' as const, lineHeight: 22 },
  callout: { fontFamily: FONTS.sans, fontSize: 16, fontWeight: '500' as const, lineHeight: 21 },
  subheadline: { fontFamily: FONTS.sans, fontSize: 15, fontWeight: '500' as const, lineHeight: 20 },
  footnote: { fontFamily: FONTS.sans, fontSize: 13, fontWeight: '400' as const, lineHeight: 18 },
  caption: { fontFamily: FONTS.sans, fontSize: 12, fontWeight: '500' as const, lineHeight: 16 },
  micro: { fontFamily: FONTS.sans, fontSize: 11, fontWeight: '600' as const, lineHeight: 14 },
  mono: {
    fontFamily: FONTS.mono,
    fontVariant: ['tabular-nums'] as ('tabular-nums')[],
  },
};

export const RADIUS = {
  control: 8,   // Buttons, controls, segmented pills
  card: 14,     // Grouped cards (10-20px)
  sheet: 20,    // Bottom sheets, modals (10-20px)
  pill: 999,
};

export const TOUCH = {
  minSize: 44,  // Apple HIG minimum 44x44pt hit target
  gap: 12,      // Minimum 12pt separation between interactive buttons
};

export const SQUIRCLE: ViewStyle = {
  borderCurve: 'continuous',
};
