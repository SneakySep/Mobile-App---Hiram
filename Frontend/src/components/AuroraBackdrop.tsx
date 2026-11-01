/**
 * The aurora canvas behind the glass. Large radial gradients give the blur and
 * translucency something to refract, so the interface reads as liquid instead
 * of flat translucent cards. Static by design: no continuous animation cost.
 */

import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, Ellipse, RadialGradient, Rect, Stop } from 'react-native-svg';
import { colors } from '@/theme';

type AuroraVariant = 'default' | 'auth' | 'detail';

interface Blob {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  color: string;
  opacity: number;
}

const BLOBS: Record<AuroraVariant, Blob[]> = {
  default: [
    { cx: 342, cy: 74, rx: 224, ry: 202, color: colors.auroraMint, opacity: 0.82 },
    { cx: 12, cy: 382, rx: 218, ry: 272, color: colors.auroraSky, opacity: 0.62 },
    { cx: 366, cy: 774, rx: 252, ry: 238, color: colors.auroraIris, opacity: 0.52 },
    { cx: 96, cy: 116, rx: 176, ry: 150, color: '#FFFFFF', opacity: 0.5 },
  ],
  auth: [
    { cx: 34, cy: 108, rx: 260, ry: 238, color: colors.auroraMint, opacity: 0.86 },
    { cx: 382, cy: 318, rx: 226, ry: 228, color: colors.auroraSky, opacity: 0.7 },
    { cx: 108, cy: 806, rx: 288, ry: 258, color: colors.auroraIris, opacity: 0.58 },
  ],
  detail: [
    { cx: 340, cy: 42, rx: 232, ry: 198, color: colors.auroraSky, opacity: 0.6 },
    { cx: 38, cy: 734, rx: 240, ry: 236, color: colors.auroraMint, opacity: 0.66 },
    { cx: 350, cy: 460, rx: 186, ry: 198, color: colors.auroraIris, opacity: 0.34 },
  ],
};

export function AuroraBackdrop({
  variant = 'default',
}: {
  variant?: AuroraVariant;
}): React.JSX.Element {
  const rawId = React.useId();
  const id = rawId.replace(/[^a-zA-Z0-9_-]/g, '');
  const blobs = BLOBS[variant];

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%" viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice">
        <Defs>
          {blobs.map((blob, index) => (
            <RadialGradient
              key={`${id}-gradient-${index}`}
              id={`${id}-blob-${index}`}
              cx="50%"
              cy="50%"
              r="50%"
            >
              <Stop offset="0" stopColor={blob.color} stopOpacity={blob.opacity} />
              <Stop offset="0.55" stopColor={blob.color} stopOpacity={blob.opacity * 0.55} />
              <Stop offset="1" stopColor={blob.color} stopOpacity={0} />
            </RadialGradient>
          ))}
        </Defs>
        <Rect x="0" y="0" width="390" height="844" fill={colors.background} />
        {blobs.map((blob, index) => (
          <Ellipse
            key={`${id}-blob-${index}`}
            cx={blob.cx}
            cy={blob.cy}
            rx={blob.rx}
            ry={blob.ry}
            fill={`url(#${id}-blob-${index})`}
          />
        ))}
      </Svg>
      <View style={styles.veil} />
    </View>
  );
}

const styles = StyleSheet.create({
  veil: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(245, 252, 253, 0.18)',
  },
});
