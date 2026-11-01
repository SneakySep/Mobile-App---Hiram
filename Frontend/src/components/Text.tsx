import React from 'react';
import { StyleSheet, Text as RNText } from 'react-native';
import type { TextProps, TextStyle } from 'react-native';
import { colors, fonts } from '@/theme';

/**
 * App-wide Text primitive.
 *
 * React Native does not let a custom font file pick its own weight on all
 * platforms, so we map fontWeight onto the matching Manrope face. An explicit
 * fontFamily (for example the display face on a balance) always wins.
 */
export function Text({ style, ...props }: TextProps): React.JSX.Element {
  const flat = (StyleSheet.flatten(style) ?? {}) as TextStyle;
  const { fontWeight, ...rest } = flat;
  const family = flat.fontFamily ?? familyForWeight(fontWeight);

  return <RNText {...props} style={[styles.base, rest, { fontFamily: family }]} />;
}

function familyForWeight(weight: TextStyle['fontWeight']): string {
  switch (weight) {
    case '700':
    case '800':
    case '900':
      return fonts.bold;
    case '600':
      return fonts.semibold;
    case '500':
      return fonts.medium;
    default:
      return fonts.regular;
  }
}

const styles = StyleSheet.create({
  base: { color: colors.text },
});
