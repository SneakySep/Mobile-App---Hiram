import React from 'react';
import { StyleSheet, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import { colors, fonts, radii } from '@/theme';
import { Text } from './Text';

interface ChipProps {
  label: string;
  tone?: 'pending' | 'partial' | 'settled' | 'overdue' | 'neutral';
  style?: StyleProp<ViewStyle>;
}

const tones: Record<NonNullable<ChipProps['tone']>, { bg: string; fg: string }> = {
  pending: { bg: colors.warningSoft, fg: colors.warning },
  partial: { bg: colors.infoSoft, fg: colors.info },
  settled: { bg: colors.successSoft, fg: colors.success },
  overdue: { bg: colors.dangerSoft, fg: colors.danger },
  neutral: { bg: 'rgba(255, 255, 255, 0.5)', fg: colors.textMuted },
};

export function StatusChip({ label, tone = 'neutral', style }: ChipProps): React.JSX.Element {
  const palette = tones[tone];
  return (
    <View style={[styles.chip, { backgroundColor: palette.bg }, style]}>
      <View style={[styles.dot, { backgroundColor: palette.fg }]} />
      <Text style={[styles.text, { color: palette.fg }]}>{label}</Text>
    </View>
  );
}

/**
 * Debt status pill. An unpaid-but-past-due debt shows "Overdue" instead of
 * "Pending"/"Partial", because that is the fact the user actually needs.
 */
export function DebtStatusChip({
  status,
  isOverdue,
}: {
  status: string;
  isOverdue: boolean;
}): React.JSX.Element {
  if (isOverdue && status !== 'settled') {
    return <StatusChip label="Overdue" tone="overdue" />;
  }
  if (status === 'settled') {
    return <StatusChip label="Settled" tone="settled" />;
  }
  if (status === 'partial') {
    return <StatusChip label="Partial" tone="partial" />;
  }
  return <StatusChip label="Pending" tone="pending" />;
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4.5,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.5)',
    alignSelf: 'flex-start',
  },
  dot: {
    width: 5,
    height: 5,
    borderRadius: radii.pill,
  },
  text: {
    fontFamily: fonts.bold,
    fontSize: 10.5,
    letterSpacing: 0.2,
  },
});
