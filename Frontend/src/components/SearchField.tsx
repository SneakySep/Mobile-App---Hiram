/**
 * Glass search bar used by the ledger and people lists.
 *
 * A plain translucent shell rather than a blur pass: search bars repeat on
 * several screens and should stay cheap while still catching the light.
 */

import React from 'react';
import { Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import { Search, X } from './icons';
import { colors, fonts, radii, shadows, spacing } from '@/theme';

export function SearchField({
  value,
  onChangeText,
  placeholder,
  accessibilityLabel = 'Search',
  style,
}: {
  value: string;
  onChangeText: (text: string) => void;
  placeholder: string;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}): React.JSX.Element {
  return (
    <View style={[styles.shell, style]}>
      <Search size={18} color={colors.textMuted} strokeWidth={1.9} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textFaint}
        autoCapitalize="none"
        autoCorrect={false}
        accessibilityLabel={accessibilityLabel}
        style={[styles.input, Platform.OS === 'web' ? styles.webInput : null]}
      />
      {value !== '' ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Clear search"
          onPress={() => onChangeText('')}
          hitSlop={8}
          style={({ pressed }) => [styles.clear, pressed ? styles.clearPressed : null]}
        >
          <X size={14} color={colors.textMuted} strokeWidth={2.1} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  shell: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 52,
    paddingHorizontal: spacing.md + 2,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.85)',
    backgroundColor: 'rgba(255, 255, 255, 0.58)',
    ...shadows.soft,
  },
  input: {
    flex: 1,
    paddingVertical: 10,
    fontFamily: fonts.regular,
    fontSize: 14.5,
    color: colors.text,
  },
  // Browsers ring the actual input; the glass shell already shows focus.
  webInput: {
    outlineStyle: 'solid',
    outlineWidth: 0,
  },
  clear: {
    width: 28,
    height: 28,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.7)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.6)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearPressed: { opacity: 0.6 },
});
