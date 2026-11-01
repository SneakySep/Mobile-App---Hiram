/**
 * Tidal Glass design tokens.
 *
 * The palette keeps money legible (dark ink on pale glass) while the aurora
 * backdrop, gradient rims, and lagoon accents carry the Liquid Glass feeling.
 * One source of truth for colour, type, spacing, radius, and elevation.
 */

import { Platform } from 'react-native';
import type { ViewStyle } from 'react-native';

/**
 * Android's elevation renderer composites the shadow through the same layer as
 * the view. On glass surfaces that layer also has a translucent fill and a
 * rounded clip, which can show up as an inset light rectangle. Use the
 * New Architecture boxShadow implementation instead: it draws the shadow
 * outside the border box and never needs an elevation outline.
 *
 * The CSS-style boxShadow path needs Android 9 (API 28) or newer. Older
 * devices keep the glass rim and border but skip the drop shadow rather than
 * risking the artifact.
 */
function platformShadow(iosStyle: ViewStyle, androidBoxShadow: string): ViewStyle {
  if (Platform.OS === 'android') {
    return Number(Platform.Version) >= 28 ? { boxShadow: androidBoxShadow } : {};
  }

  return iosStyle;
}

export const colors = {
  // Canvas and aurora
  background: '#EAF4F6',
  backgroundDeep: '#DDEEF2',
  auroraMint: '#6FE3C1',
  auroraSky: '#74C0FF',
  auroraIris: '#C7B8FF',

  // Glass materials
  surface: 'rgba(255, 255, 255, 0.62)',
  surfaceStrong: 'rgba(255, 255, 255, 0.82)',
  surfaceMuted: 'rgba(255, 255, 255, 0.4)',
  surfaceSolid: '#FFFFFF',
  glassTint: 'rgba(255, 255, 255, 0.38)',
  glassClear: 'rgba(255, 255, 255, 0.2)',
  glassDeep: 'rgba(240, 250, 251, 0.76)',
  border: 'rgba(255, 255, 255, 0.7)',
  borderStrong: 'rgba(178, 211, 218, 0.7)',
  rim: 'rgba(255, 255, 255, 0.94)',
  rimSoft: 'rgba(255, 255, 255, 0.42)',
  hairline: 'rgba(8, 30, 38, 0.08)',

  // Ink
  text: '#081E26',
  textMuted: '#4A6470',
  textFaint: '#718793',

  // Brand
  primary: '#0B6E7A',
  primaryDark: '#064E58',
  primaryBright: '#0E9F8A',
  primarySoft: 'rgba(11, 110, 122, 0.11)',
  primaryText: '#FFFFFF',
  accent: '#2F80ED',
  accentSoft: 'rgba(47, 128, 237, 0.12)',

  // States
  danger: '#C9362B',
  dangerSoft: 'rgba(201, 54, 43, 0.1)',
  warning: '#A96400',
  warningSoft: 'rgba(191, 122, 8, 0.13)',
  success: '#087A5B',
  successSoft: 'rgba(8, 122, 91, 0.12)',
  info: '#1F63B0',
  infoSoft: 'rgba(31, 99, 176, 0.12)',
  overlay: 'rgba(4, 22, 27, 0.4)',

  // Gradient endpoints
  heroStart: '#063B47',
  heroMid: '#075663',
  heroEnd: '#0B6E7A',
};

export const statusColors: Record<string, { bg: string; fg: string; label: string }> = {
  pending: { bg: colors.warningSoft, fg: colors.warning, label: 'Pending' },
  partial: { bg: colors.infoSoft, fg: colors.info, label: 'Partial' },
  settled: { bg: colors.successSoft, fg: colors.success, label: 'Settled' },
  overdue: { bg: colors.dangerSoft, fg: colors.danger, label: 'Overdue' },
};

export const gradients = {
  /** Primary action / active tab. */
  lagoon: [colors.primary, colors.primaryBright] as const,
  lagoonDeep: ['#075863', colors.primary] as const,
  /** Balance hero — deep water with a teal lift. */
  hero: [colors.heroStart, colors.heroMid, colors.heroEnd] as const,
  /** Specular rim: bright top-left, soft middle, lifted bottom-right. */
  rim: ['rgba(255, 255, 255, 0.98)', 'rgba(255, 255, 255, 0.22)', 'rgba(255, 255, 255, 0.7)'] as const,
  rimDark: ['rgba(255, 255, 255, 0.46)', 'rgba(255, 255, 255, 0.06)', 'rgba(255, 255, 255, 0.22)'] as const,
  /** Top sheen inside glass. */
  sheen: ['rgba(255, 255, 255, 0.5)', 'rgba(255, 255, 255, 0.08)', 'rgba(255, 255, 255, 0)'] as const,
  danger: ['#D24538', '#A92B22'] as const,
  /** Hairline washes over the aurora backdrop. */
  auroraFade: ['rgba(234, 244, 246, 0)', 'rgba(234, 244, 246, 0.42)'] as const,
};

export const fonts = {
  display: 'Manrope_700Bold',
  displayBold: 'Manrope_800ExtraBold',
  extraBold: 'Manrope_800ExtraBold',
  bold: 'Manrope_700Bold',
  semibold: 'Manrope_600SemiBold',
  medium: 'Manrope_500Medium',
  regular: 'Manrope_400Regular',
};

export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 40,
};

export const radii = {
  sm: 12,
  md: 16,
  lg: 22,
  xl: 30,
  xxl: 38,
  pill: 999,
};

export const typography = {
  display: {
    fontFamily: fonts.displayBold,
    fontSize: 38,
    lineHeight: 44,
    color: colors.text,
    letterSpacing: -1.1,
  },
  title: {
    fontFamily: fonts.display,
    fontSize: 29,
    lineHeight: 35,
    color: colors.text,
    letterSpacing: -0.7,
  },
  heading: {
    fontFamily: fonts.bold,
    fontSize: 18,
    lineHeight: 24,
    color: colors.text,
    letterSpacing: -0.25,
  },
  body: {
    fontFamily: fonts.regular,
    fontSize: 15,
    lineHeight: 22,
    color: colors.text,
  },
  bodyStrong: {
    fontFamily: fonts.semibold,
    fontSize: 15,
    lineHeight: 22,
    color: colors.text,
  },
  small: {
    fontFamily: fonts.regular,
    fontSize: 13,
    lineHeight: 19,
    color: colors.textMuted,
  },
  label: {
    fontFamily: fonts.semibold,
    fontSize: 11,
    lineHeight: 16,
    color: colors.textMuted,
    letterSpacing: 1,
    textTransform: 'uppercase' as const,
  },
  caption: {
    fontFamily: fonts.medium,
    fontSize: 12,
    lineHeight: 16,
    color: colors.textFaint,
  },
  money: {
    fontVariant: ['tabular-nums' as const],
  },
};

export const shadows = {
  card: platformShadow(
    {
      shadowColor: '#0A4650',
      shadowOffset: { width: 0, height: 10 },
      shadowOpacity: 0.1,
      shadowRadius: 24,
    },
    '0px 10px 24px rgba(10, 70, 80, 0.10)',
  ),
  soft: platformShadow(
    {
      shadowColor: '#0A4650',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.07,
      shadowRadius: 12,
    },
    '0px 4px 12px rgba(10, 70, 80, 0.07)',
  ),
  floating: platformShadow(
    {
      shadowColor: '#052F36',
      shadowOffset: { width: 0, height: 18 },
      shadowOpacity: 0.24,
      shadowRadius: 34,
    },
    '0px 18px 34px rgba(5, 47, 54, 0.24)',
  ),
  glow: platformShadow(
    {
      shadowColor: '#0B6E7A',
      shadowOffset: { width: 0, height: 10 },
      shadowOpacity: 0.32,
      shadowRadius: 22,
    },
    '0px 10px 22px rgba(11, 110, 122, 0.32)',
  ),
};

export const layout = {
  maxContentWidth: 720,
  screenPadding: spacing.lg,
  /** Space reserved for the floating tab capsule. */
  tabBarSpace: 116,
  /** Space reserved for sticky glass action bars. */
  footerSpace: 24,
};
