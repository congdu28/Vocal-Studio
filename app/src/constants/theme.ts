import { Platform, ViewStyle } from 'react-native';

/**
 * Vocal Studio v2.3 — Soft Glass / Liquid Glass Design Tokens
 * - Atmospheric deep midnight canvas so translucent glass panels genuinely refract soft light
 * - Luminous specular glass borders & generous continuous corners
 * - Single primary accent: Apple System Blue (#0A84FF / #0071E3)
 * - High contrast (>= 4.5:1) for all readable labels and controls
 */
export const COLORS = {
  // Atmospheric midnight canvas
  bg: '#05070D',
  bgMid: '#091020',
  bgEnd: '#05070C',
  stage: 'rgba(18, 23, 34, 0.56)',

  // Soft & Liquid Glass layers
  surface: 'rgba(22, 27, 39, 0.58)',
  surfaceElevated: 'rgba(255, 255, 255, 0.11)',
  surfacePressed: 'rgba(255, 255, 255, 0.17)',
  glass: 'rgba(20, 26, 38, 0.52)',
  glassCard: 'rgba(22, 28, 42, 0.58)',
  glassStrong: 'rgba(14, 18, 28, 0.84)',
  glassPill: 'rgba(255, 255, 255, 0.08)',
  glassPillActive: 'rgba(255, 255, 255, 0.16)',

  // Luminous specular borders
  hairline: 'rgba(255, 255, 255, 0.10)',
  hairlineStrong: 'rgba(255, 255, 255, 0.20)',
  specularTop: 'rgba(255, 255, 255, 0.26)',

  // Labels (high contrast on midnight glass)
  label: '#F8FAFF',
  labelSecondary: '#B5BDCE',
  labelTertiary: '#8F99AD',
  labelMuted: '#6E788E',

  // Single Primary Accent (Apple System Blue)
  accent: '#3B9CFF',
  accentFill: '#0A84FF',
  accentSoft: 'rgba(10, 132, 255, 0.18)',
  accentBorder: 'rgba(59, 156, 255, 0.52)',

  // Waveform neutral
  waveInactive: 'rgba(255, 255, 255, 0.22)',

  // Semantic
  recordRed: '#FF453A',
  recordRedSoft: 'rgba(255, 69, 58, 0.18)',
  dangerText: '#FF7B73',
  success: '#32D74B',
  successSoft: 'rgba(50, 215, 75, 0.16)',
  warning: '#FFD60A',
  warningSoft: 'rgba(255, 214, 10, 0.14)',

  // Backward-compatible aliases
  border: 'rgba(255, 255, 255, 0.10)',
  borderStrong: 'rgba(255, 255, 255, 0.20)',
  text: '#F8FAFF',
  textSecondary: '#B5BDCE',
  textMuted: '#8F99AD',
  primary: '#0A84FF',
  primaryLight: '#3B9CFF',
  cyan: '#3B9CFF',
  danger: '#FF453A',
  surfaceHover: 'rgba(255, 255, 255, 0.16)',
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
  control: 14,  // Soft rounded controls & inputs
  card: 22,     // Soft Liquid Glass cards
  sheet: 28,    // Floating bottom sheets & modals
  pill: 999,    // Capsule buttons & floating tab bar
};

export const TOUCH = {
  minSize: 44,
  gap: 12,
};

export const SQUIRCLE: ViewStyle = {
  borderCurve: 'continuous',
};

export const GLASS_CARD_STYLE: ViewStyle = {
  backgroundColor: COLORS.glassCard,
  borderRadius: RADIUS.card,
  borderWidth: 1,
  borderColor: COLORS.hairline,
  borderTopColor: 'rgba(255, 255, 255, 0.16)',
  ...SQUIRCLE,
};
