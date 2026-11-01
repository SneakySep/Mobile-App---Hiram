/**
 * Liquid Glass material.
 *
 * True iOS 26 refraction is not exposed to React Native, so a glass surface is
 * composed from four layers instead: a backdrop blur, a translucent tint, a
 * gradient specular rim, and a soft sheen. Android and browsers without
 * backdrop-filter still get a convincing result from the tint and rim.
 */

import React from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, gradients, radii, shadows } from '@/theme';

type GlassTone = 'regular' | 'strong' | 'clear' | 'deep';

interface GlassSurfaceProps {
  children?: React.ReactNode;
  /** Outer layout styles: width, margin, gap-bearing wrappers. */
  style?: StyleProp<ViewStyle>;
  /** Inner content styles, applied inside the clipped material. */
  contentStyle?: StyleProp<ViewStyle>;
  radius?: number;
  padding?: number;
  /** Disable blur for long lists; the tint and rim still read as glass. */
  blur?: boolean;
  tone?: GlassTone;
  shadow?: boolean;
}

const TONES: Record<
  GlassTone,
  { tint: string; fallback: string; intensity: number }
> = {
  regular: { tint: colors.glassTint, fallback: 'rgba(255, 255, 255, 0.74)', intensity: 34 },
  strong: { tint: 'rgba(255, 255, 255, 0.52)', fallback: 'rgba(255, 255, 255, 0.9)', intensity: 58 },
  clear: { tint: colors.glassClear, fallback: 'rgba(255, 255, 255, 0.56)', intensity: 22 },
  deep: { tint: 'rgba(235, 249, 250, 0.5)', fallback: 'rgba(240, 250, 251, 0.9)', intensity: 44 },
};

const CAN_BLUR = Platform.OS !== 'android';

export function GlassSurface({
  children,
  style,
  contentStyle,
  radius = radii.lg,
  padding,
  blur = true,
  tone = 'regular',
  shadow = true,
}: GlassSurfaceProps): React.JSX.Element {
  const material = TONES[tone];

  return (
    <View
      style={[
        styles.outer,
        shadow ? shadows.card : null,
        { borderRadius: radius },
        style,
      ]}
    >
      <LinearGradient
        colors={gradients.rim}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.rimGradient, { borderRadius: radius }]}
      >
        <View
          style={[
            styles.clip,
            { borderRadius: Math.max(radius - 1, 0), backgroundColor: material.fallback },
            contentStyle,
          ]}
        >
          {blur && CAN_BLUR ? (
            <BlurView
              intensity={material.intensity}
              tint="light"
              pointerEvents="none"
              style={StyleSheet.absoluteFill}
            />
          ) : null}

          <View
            pointerEvents="none"
            style={[StyleSheet.absoluteFill, { backgroundColor: material.tint }]}
          />

          <LinearGradient
            pointerEvents="none"
            colors={gradients.sheen}
            locations={[0, 0.34, 0.72]}
            start={{ x: 0.08, y: 0 }}
            end={{ x: 0.92, y: 1 }}
            style={StyleSheet.absoluteFill}
          />

          <View style={padding === undefined ? undefined : { padding }}>{children}</View>

          <View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFill,
              styles.innerRim,
              { borderRadius: Math.max(radius - 1, 0) },
            ]}
          />
        </View>
      </LinearGradient>
    </View>
  );
}

/** A small translucent capsule that does not pay for a blur pass. */
export function GlassPill({
  children,
  style,
  tone = 'clear',
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  tone?: 'clear' | 'regular' | 'primary' | 'danger' | 'success';
}): React.JSX.Element {
  const backgrounds: Record<string, string> = {
    clear: 'rgba(255, 255, 255, 0.5)',
    regular: 'rgba(255, 255, 255, 0.66)',
    primary: colors.primarySoft,
    danger: colors.dangerSoft,
    success: colors.successSoft,
  };

  return (
    <View
      style={[
        styles.pill,
        { backgroundColor: backgrounds[tone], borderColor: colors.rimSoft },
        style,
      ]}
    >
      {children}
    </View>
  );
}

/** Soft top-edge highlight used on dark hero surfaces. */
export function HeroSheen(): React.JSX.Element {
  return (
    <LinearGradient
      pointerEvents="none"
      colors={['rgba(255, 255, 255, 0.24)', 'rgba(255, 255, 255, 0.04)', 'rgba(255, 255, 255, 0)']}
      locations={[0, 0.45, 0.8]}
      start={{ x: 0.08, y: 0 }}
      end={{ x: 0.55, y: 1 }}
      style={StyleSheet.absoluteFill}
    />
  );
}

const styles = StyleSheet.create({
  outer: {
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
  },
  rimGradient: {
    padding: 1,
  },
  clip: {
    overflow: 'hidden',
  },
  innerRim: {
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  pill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radii.pill,
    borderWidth: 1,
  },
});
