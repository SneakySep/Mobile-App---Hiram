import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import type { GestureResponderEvent, StyleProp, ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { tapHaptic } from '@/lib/haptics';
import { colors, fonts, gradients, radii, shadows, spacing } from '@/theme';
import { GlassSurface } from './Glass';
import { Text } from './Text';

export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost' | 'soft';
export type ButtonSize = 'md' | 'sm';

interface ButtonProps {
  label: string;
  onPress?: (event: GestureResponderEvent) => void | Promise<void>;
  variant?: ButtonVariant;
  size?: ButtonSize;
  disabled?: boolean;
  loading?: boolean;
  fullWidth?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

const TEXT_COLORS: Record<ButtonVariant, string> = {
  primary: colors.primaryText,
  secondary: colors.text,
  danger: colors.primaryText,
  ghost: colors.primary,
  soft: colors.primary,
};

export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  disabled = false,
  loading = false,
  fullWidth = false,
  leftIcon,
  rightIcon,
  style,
}: ButtonProps): React.JSX.Element {
  const inactive = disabled || loading;
  const deep = variant === 'primary' || variant === 'danger';

  const handlePress = (event: GestureResponderEvent): void => {
    if (inactive) return;
    tapHaptic();
    void onPress?.(event);
  };

  return (
    <View
      style={[
        styles.outer,
        deep ? shadows.glow : null,
        deep
          ? { backgroundColor: variant === 'danger' ? colors.danger : colors.primary }
          : null,
        fullWidth ? styles.fullWidth : null,
        style,
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled: inactive, busy: loading }}
        onPress={inactive ? undefined : handlePress}
        style={({ pressed }) => [
          styles.base,
          size === 'sm' ? styles.sm : styles.md,
          variant === 'secondary' ? styles.secondary : null,
          variant === 'soft' ? styles.soft : null,
          variant === 'ghost' ? styles.ghost : null,
          inactive ? styles.disabled : null,
          pressed && !inactive ? styles.pressed : null,
        ]}
      >
        {variant === 'primary' ? (
          <LinearGradient
            pointerEvents="none"
            colors={gradients.lagoon}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
        ) : null}
        {variant === 'danger' ? (
          <LinearGradient
            pointerEvents="none"
            colors={gradients.danger}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
        ) : null}
        {deep ? (
          <LinearGradient
            pointerEvents="none"
            colors={['rgba(255,255,255,0.24)', 'rgba(255,255,255,0)']}
            start={{ x: 0, y: 0 }}
            end={{ x: 0.4, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
        ) : null}

        {loading ? (
          <ActivityIndicator size="small" color={TEXT_COLORS[variant]} />
        ) : (
          <View style={styles.content}>
            {leftIcon}
            <Text
              style={[
                styles.text,
                { color: TEXT_COLORS[variant] },
                size === 'sm' ? styles.textSm : null,
              ]}
            >
              {label}
            </Text>
            {rightIcon}
          </View>
        )}
      </Pressable>
    </View>
  );
}

interface CardProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: (event: GestureResponderEvent) => void;
  padded?: boolean;
  accessibilityLabel?: string;
  /** Long lists should set false to avoid one blur pass per row. */
  blur?: boolean;
  tone?: 'regular' | 'strong' | 'clear' | 'deep';
}

export function Card({
  children,
  style,
  onPress,
  padded = true,
  accessibilityLabel,
  blur = true,
  tone = 'regular',
}: CardProps): React.JSX.Element {
  const surface = (
    <GlassSurface
      blur={blur}
      tone={tone}
      radius={radii.lg}
      shadow={blur}
      contentStyle={[padded ? styles.cardPadded : null, style]}
    >
      {children}
    </GlassSurface>
  );

  if (onPress === undefined) {
    return surface;
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={(event) => {
        tapHaptic();
        onPress(event);
      }}
      style={({ pressed }) => [pressed ? styles.cardPressed : null]}
    >
      {surface}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  outer: {
    borderRadius: radii.pill,
    alignSelf: 'flex-start',
  },
  fullWidth: { alignSelf: 'stretch', width: '100%' },
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.4)',
    borderRadius: radii.pill,
    paddingHorizontal: spacing.xl,
    overflow: 'hidden',
  },
  md: { minHeight: 52 },
  sm: { minHeight: 40, paddingHorizontal: spacing.lg },
  secondary: {
    backgroundColor: 'rgba(255, 255, 255, 0.58)',
    borderColor: 'rgba(255, 255, 255, 0.82)',
  },
  soft: {
    backgroundColor: colors.primarySoft,
    borderColor: 'rgba(255, 255, 255, 0.55)',
  },
  ghost: { backgroundColor: 'transparent', borderColor: 'transparent' },
  content: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
  disabled: { opacity: 0.42 },
  pressed: { opacity: 0.92, transform: [{ scale: 0.98 }] },
  text: { fontFamily: fonts.bold, fontSize: 15, letterSpacing: 0.1 },
  textSm: { fontSize: 13, letterSpacing: 0.05 },
  cardPadded: { padding: spacing.lg },
  cardPressed: { opacity: 0.9, transform: [{ scale: 0.992 }] },
});
