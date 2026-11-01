import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { CalendarDays, ChevronDown, X } from './icons';
import { Text } from './Text';
import { tapHaptic } from '@/lib/haptics';
import { formatDateOnly } from '@/lib/format';
import { colors, fonts, radii, shadows, spacing } from '@/theme';

interface DateFieldProps {
  label: string;
  value: string;
  placeholder?: string;
  error?: string | null;
  hint?: string | null;
  onPress: () => void;
  onClear?: () => void;
}

/** Pressable date field that opens the shared calendar sheet. */
export function DateField({
  label,
  value,
  placeholder = 'No due date',
  error,
  hint,
  onPress,
  onClear,
}: DateFieldProps): React.JSX.Element {
  return (
    <View style={styles.wrapper}>
      <Text style={styles.label}>{label}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={value ? `Due date ${formatDateOnly(value)}` : 'Choose a due date'}
        onPress={() => {
          tapHaptic();
          onPress();
        }}
        style={({ pressed }) => [
          styles.field,
          error ? styles.invalid : null,
          pressed ? styles.pressed : null,
        ]}
      >
        <View style={styles.iconWell}>
          <CalendarDays size={17} color={colors.primary} strokeWidth={2} />
        </View>
        <Text style={[styles.value, !value ? styles.placeholder : null]}>
          {value ? formatDateOnly(value) : placeholder}
        </Text>
        {value && onClear ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Clear due date"
            onPress={(event) => {
              // Keep the clear control from also opening the calendar on web.
              event.stopPropagation();
              tapHaptic();
              onClear();
            }}
            hitSlop={8}
            style={styles.clear}
          >
            <X size={14} color={colors.textMuted} strokeWidth={2.1} />
          </Pressable>
        ) : (
          <ChevronDown size={17} color={colors.textMuted} strokeWidth={2.1} />
        )}
      </Pressable>
      {error ? <Text style={styles.error}>{error}</Text> : hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: 7 },
  label: {
    fontFamily: fonts.semibold,
    fontSize: 10.5,
    color: colors.textMuted,
    letterSpacing: 1,
    textTransform: 'uppercase',
    paddingHorizontal: 2,
  },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 54,
    paddingHorizontal: spacing.md,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.82)',
    backgroundColor: 'rgba(255, 255, 255, 0.5)',
    ...shadows.soft,
  },
  pressed: { opacity: 0.82, transform: [{ scale: 0.997 }] },
  invalid: {
    borderColor: 'rgba(201, 54, 43, 0.5)',
    backgroundColor: 'rgba(201, 54, 43, 0.055)',
  },
  iconWell: {
    width: 30,
    height: 30,
    borderRadius: radii.pill,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  value: { flex: 1, fontFamily: fonts.medium, fontSize: 15, color: colors.text },
  placeholder: { color: colors.textFaint, fontFamily: fonts.regular },
  clear: {
    width: 26,
    height: 26,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  error: { fontFamily: fonts.medium, fontSize: 12.5, color: colors.danger, lineHeight: 17, paddingHorizontal: 2 },
  hint: { fontFamily: fonts.regular, fontSize: 12.5, color: colors.textMuted, lineHeight: 17, paddingHorizontal: 2 },
});
