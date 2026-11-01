/**
 * Pressable glass surface with a separate shadow host.
 *
 * Android elevation and clipped translucent materials do not compose reliably
 * on the same native view. Keeping the shadow on an outer host and the rounded
 * clip on an inner Pressable gives both platforms a stable surface.
 */

import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import { radii, shadows } from '@/theme';

type PressableProps = React.ComponentProps<typeof Pressable>;

interface GlassPressableProps {
  children: React.ReactNode;
  onPress?: PressableProps['onPress'];
  disabled?: boolean;
  accessibilityLabel?: string;
  accessibilityRole?: PressableProps['accessibilityRole'];
  accessibilityState?: PressableProps['accessibilityState'];
  /** Outer layout styles: flex, width, height, margins. */
  style?: StyleProp<ViewStyle>;
  /** Inner material styles: background, border, padding, layout. */
  contentStyle?: StyleProp<ViewStyle>;
  /** Pressed feedback for the inner material. Defaults to opacity + scale. */
  pressedStyle?: StyleProp<ViewStyle>;
  radius?: number;
  shadow?: keyof typeof shadows;
  testID?: string;
}

export function GlassPressable({
  children,
  onPress,
  disabled = false,
  accessibilityLabel,
  accessibilityRole = 'button',
  accessibilityState,
  style,
  contentStyle,
  pressedStyle,
  radius = radii.lg,
  shadow = 'soft',
  testID,
}: GlassPressableProps): React.JSX.Element {
  return (
    <View style={[shadows[shadow], { borderRadius: radius }, style]}>
      <Pressable
        accessibilityRole={accessibilityRole}
        accessibilityLabel={accessibilityLabel}
        accessibilityState={accessibilityState}
        disabled={disabled}
        onPress={onPress}
        testID={testID}
        style={({ pressed }) => [
          styles.surface,
          { borderRadius: radius },
          contentStyle,
          pressed && !disabled ? (pressedStyle ?? styles.pressed) : null,
        ]}
      >
        {children}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  surface: {
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.8)',
    backgroundColor: 'rgba(255, 255, 255, 0.56)',
    overflow: 'hidden',
  },
  pressed: { opacity: 0.9, transform: [{ scale: 0.98 }] },
});
