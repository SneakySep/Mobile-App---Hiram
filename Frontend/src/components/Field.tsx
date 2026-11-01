/**
 * Labelled text input with inline error text. `error` is expected to be either
 * the client-side validation message or the server's field message - the
 * screens merge the two with server winning.
 *
 * The field is an inset glass well: a translucent shell with a bright rim and
 * a lagoon focus ring, so it reads as part of the same material as the cards.
 */

import React from 'react';
import { Platform, StyleSheet, TextInput, View } from 'react-native';
import type { StyleProp, TextStyle, TextInputProps, ViewStyle } from 'react-native';
import { colors, fonts, radii, shadows, spacing } from '@/theme';
import { Text } from './Text';

interface FieldProps extends Omit<TextInputProps, 'style'> {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  error?: string | null;
  hint?: string | null;
  multiline?: boolean;
  /** Rendered to the right of the label, e.g. the currency for amount fields. */
  adornment?: string | null;
  containerStyle?: StyleProp<ViewStyle>;
  inputStyle?: StyleProp<TextStyle>;
}

export function Field({
  label,
  value,
  onChangeText,
  error,
  hint,
  multiline = false,
  adornment,
  containerStyle,
  inputStyle,
  ...inputProps
}: FieldProps): React.JSX.Element {
  const [focused, setFocused] = React.useState(false);

  return (
    <View style={[styles.wrapper, containerStyle]}>
      <View style={styles.labelRow}>
        <Text style={styles.label}>{label}</Text>
        {adornment ? (
          <View style={styles.adornmentChip}>
            <Text style={styles.adornment}>{adornment}</Text>
          </View>
        ) : null}
      </View>

      <View
        collapsable={false}
        style={[
          styles.shell,
          multiline ? styles.shellMultiline : null,
          focused ? styles.focused : null,
          error ? styles.invalid : null,
        ]}
      >
        <TextInput
          value={value}
          onChangeText={onChangeText}
          multiline={multiline}
          numberOfLines={multiline ? 3 : 1}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholderTextColor={colors.textFaint}
          selectionColor={colors.primary}
          style={[
            styles.input,
            multiline ? styles.multiline : null,
            Platform.OS === 'web' ? styles.webInput : null,
            inputStyle,
          ]}
          {...inputProps}
        />
      </View>

      {error ? <Text style={styles.error}>{error}</Text> : hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: 7 },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingHorizontal: 2,
  },
  label: {
    fontFamily: fonts.semibold,
    fontSize: 10.5,
    color: colors.textMuted,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  adornmentChip: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radii.pill,
    backgroundColor: colors.primarySoft,
  },
  adornment: { fontFamily: fonts.bold, fontSize: 10.5, color: colors.primary, letterSpacing: 0.4 },
  shell: {
    minHeight: 54,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.82)',
    borderRadius: radii.md,
    backgroundColor: 'rgba(255, 255, 255, 0.5)',
    paddingHorizontal: spacing.lg,
    justifyContent: 'center',
    ...shadows.soft,
  },
  shellMultiline: {
    minHeight: 104,
    paddingVertical: spacing.md,
    justifyContent: 'flex-start',
  },
  focused: {
    borderColor: 'rgba(11, 110, 122, 0.55)',
    backgroundColor: 'rgba(255, 255, 255, 0.72)',
  },
  invalid: {
    borderColor: 'rgba(201, 54, 43, 0.5)',
    backgroundColor: 'rgba(201, 54, 43, 0.055)',
  },
  input: {
    padding: 0,
    fontFamily: fonts.regular,
    fontSize: 15.5,
    color: colors.text,
  },
  // Browsers ring the actual input; the glass shell already shows focus.
  webInput: {
    outlineStyle: 'solid',
    outlineWidth: 0,
  },
  multiline: { minHeight: 76, textAlignVertical: 'top' },
  error: { fontFamily: fonts.medium, fontSize: 12.5, color: colors.danger, lineHeight: 17, paddingHorizontal: 2 },
  hint: { fontFamily: fonts.regular, fontSize: 12.5, color: colors.textMuted, lineHeight: 17, paddingHorizontal: 2 },
});
