import React from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { tapHaptic } from '@/lib/haptics';
import { colors, fonts, gradients, radii, spacing } from '@/theme';
import { GlassPressable } from './GlassPressable';
import { Check } from './icons';
import { Text } from './Text';

interface Option<T extends string> {
  value: T;
  label: string;
}

interface SegmentedProps<T extends string> {
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Wrap to multiple lines instead of scrolling horizontally. */
  wrap?: boolean;
  size?: 'sm' | 'md';
}

/** Chip-style selector used for status filters, sorts, and payment methods. */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  wrap = true,
  size = 'sm',
}: SegmentedProps<T>): React.JSX.Element {
  const chips = options.map((option) => {
    const active = option.value === value;
    return (
      <GlassPressable
        key={option.value}
        accessibilityState={{ selected: active }}
        onPress={() => {
          tapHaptic();
          onChange(option.value);
        }}
        radius={radii.pill}
        contentStyle={[
          styles.chip,
          size === 'md' ? styles.chipMd : null,
          active ? styles.chipActive : null,
        ]}
        pressedStyle={styles.chipPressed}
      >
        {active ? (
          <LinearGradient
            pointerEvents="none"
            colors={gradients.lagoon}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
        ) : null}
        <Text style={[styles.chipText, active ? styles.chipTextActive : null]}>{option.label}</Text>
      </GlassPressable>
    );
  });

  if (wrap) {
    return <View style={styles.wrapRow}>{chips}</View>;
  }

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.scrollRow}>
      {chips}
    </ScrollView>
  );
}

interface ToggleProps {
  label: string;
  value: boolean;
  onChange: (value: boolean) => void;
}

/** Simple labelled on/off pill (used for the "overdue only" filter). */
export function TogglePill({ label, value, onChange }: ToggleProps): React.JSX.Element {
  return (
    <GlassPressable
      accessibilityState={{ selected: value }}
      onPress={() => {
        tapHaptic();
        onChange(!value);
      }}
      radius={radii.pill}
      contentStyle={[styles.chip, styles.chipMd, value ? styles.chipDanger : null]}
      pressedStyle={styles.chipPressed}
    >
      {value ? (
        <LinearGradient
          pointerEvents="none"
          colors={gradients.danger}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
      ) : null}
      <View style={styles.toggleContent}>
        {value ? <Check size={14} color={colors.primaryText} strokeWidth={2.5} /> : null}
        <Text style={[styles.chipText, value ? styles.chipTextActive : null]}>{label}</Text>
      </View>
    </GlassPressable>
  );
}

interface ToggleSwitchProps {
  label: string;
  value: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
}

/** Compact glass on/off switch for settings that persist on this device. */
export function ToggleSwitch({
  label,
  value,
  onChange,
  disabled = false,
}: ToggleSwitchProps): React.JSX.Element {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value, disabled }}
      aria-checked={value}
      aria-disabled={disabled}
      disabled={disabled}
      hitSlop={8}
      onPress={() => {
        tapHaptic();
        onChange(!value);
      }}
      style={({ pressed }) => [
        styles.switchTrack,
        value ? styles.switchTrackOn : null,
        disabled ? styles.switchDisabled : null,
        pressed ? styles.switchPressed : null,
      ]}
    >
      <View style={[styles.switchKnob, value ? styles.switchKnobOn : null]} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', gap: spacing.sm },
  scrollRow: { alignItems: 'flex-start', gap: spacing.sm, paddingRight: spacing.sm },
  chip: {
    borderColor: 'rgba(255, 255, 255, 0.8)',
    backgroundColor: 'rgba(255, 255, 255, 0.52)',
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 7,
  },
  chipMd: { paddingVertical: 9, paddingHorizontal: spacing.lg },
  chipActive: {
    borderColor: 'rgba(255, 255, 255, 0.42)',
    backgroundColor: colors.primary,
  },
  chipDanger: {
    borderColor: 'rgba(255, 255, 255, 0.42)',
    backgroundColor: colors.danger,
  },
  chipPressed: { opacity: 0.82, transform: [{ scale: 0.98 }] },
  chipText: { fontFamily: fonts.semibold, fontSize: 12.5, color: colors.textMuted },
  chipTextActive: { color: colors.primaryText, fontFamily: fonts.bold },
  toggleContent: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  switchTrack: {
    width: 50,
    height: 30,
    padding: 3,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(9, 60, 70, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.7)',
    justifyContent: 'center',
  },
  switchTrackOn: {
    backgroundColor: colors.primary,
    borderColor: 'rgba(255, 255, 255, 0.45)',
  },
  switchKnob: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    shadowColor: '#063B47',
    shadowOpacity: 0.18,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  switchKnobOn: { transform: [{ translateX: 20 }] },
  switchDisabled: { opacity: 0.45 },
  switchPressed: { opacity: 0.8 },
});
