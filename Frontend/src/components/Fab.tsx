/**
 * Floating glass action capsule.
 *
 * Sits above the floating tab bar, so the primary create action stays in thumb
 * reach on every list screen without stealing space from the content.
 */

import React from 'react';
import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Plus } from './icons';
import { Text } from './Text';
import { GlassPressable } from './GlassPressable';
import { tapHaptic } from '@/lib/haptics';
import { colors, fonts, gradients, radii, spacing } from '@/theme';

export function FloatingActionButton({
  label,
  onPress,
}: {
  label: string;
  onPress: () => void;
}): React.JSX.Element {
  return (
    <GlassPressable
      accessibilityLabel={label}
      onPress={() => {
        tapHaptic();
        onPress();
      }}
      radius={radii.pill}
      shadow="glow"
      contentStyle={styles.surface}
      pressedStyle={styles.pressed}
    >
      <LinearGradient
        pointerEvents="none"
        colors={gradients.lagoon}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <LinearGradient
        pointerEvents="none"
        colors={['rgba(255, 255, 255, 0.32)', 'rgba(255, 255, 255, 0)']}
        start={{ x: 0, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <View style={styles.leadingIcon}>
        <Plus size={17} color={colors.primaryText} strokeWidth={2.5} />
      </View>
      <Text style={styles.label}>{label}</Text>
    </GlassPressable>
  );
}

const styles = StyleSheet.create({
  surface: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 50,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.pill,
    borderColor: 'rgba(255, 255, 255, 0.42)',
    backgroundColor: colors.primary,
  },
  pressed: { opacity: 0.92, transform: [{ scale: 0.97 }] },
  leadingIcon: { alignItems: 'center', justifyContent: 'center' },
  label: { fontFamily: fonts.bold, fontSize: 14, color: colors.primaryText, letterSpacing: -0.1 },
});
