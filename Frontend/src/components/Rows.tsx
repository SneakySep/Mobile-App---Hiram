import React from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Card } from './Button';
import { DebtStatusChip, StatusChip } from './StatusChip';
import { Banknote, ChevronRight, Landmark, Smartphone, Undo2, Wallet } from './icons';
import { Text } from './Text';
import { PAYMENT_METHOD_LABELS, SETTLEMENT_NOTE, type Debt, type Debtor, type Payment, type PaymentMethod } from '@/api/types';
import { formatDateOnly, formatMoney, parseMoney, relativeDueLabel } from '@/lib/format';
import { useAuth } from '@/auth/AuthContext';
import { tapHaptic } from '@/lib/haptics';
import { colors, fonts, gradients, radii, shadows, spacing } from '@/theme';

const AVATAR_TONES = [
  { bg: 'rgba(111, 227, 193, 0.26)', fg: '#076A56' },
  { bg: 'rgba(116, 192, 255, 0.24)', fg: '#175F9C' },
  { bg: 'rgba(199, 184, 255, 0.28)', fg: '#57469A' },
  { bg: 'rgba(255, 190, 150, 0.28)', fg: '#96501C' },
  { bg: 'rgba(255, 221, 137, 0.3)', fg: '#8A5A08' },
];

function initials(name: string | null | undefined): string {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return (parts[0] ?? '?').slice(0, 2).toUpperCase();
  return ((parts[0] ?? '')[0] + (parts[parts.length - 1] ?? '')[0]).toUpperCase();
}

function avatarTone(name: string | null | undefined): { bg: string; fg: string } {
  const seed = (name ?? '').split('').reduce((sum, char) => sum + char.charCodeAt(0), 0);
  return AVATAR_TONES[seed % AVATAR_TONES.length] ?? AVATAR_TONES[0]!;
}

function Avatar({ name }: { name: string | null | undefined }): React.JSX.Element {
  const tone = avatarTone(name);
  return (
    <View style={[styles.avatar, { backgroundColor: tone.bg }]}>
      <Text style={[styles.avatarText, { color: tone.fg }]}>{initials(name)}</Text>
    </View>
  );
}

export function DebtRow({ debt, onPress }: { debt: Debt; onPress: () => void }): React.JSX.Element {
  const { currency } = useAuth();
  const { width } = useWindowDimensions();
  const narrow = width < 360;
  const paid = parseMoney(debt.paidAmount);
  const total = parseMoney(debt.amount);
  const ratio = total > 0 ? paid / total : 0;
  const settled = debt.status === 'settled';
  const timing = settled
    ? debt.settledAt
      ? `Settled ${formatDateOnly(debt.settledAt) ?? debt.settledAt}`
      : 'Settled'
    : relativeDueLabel(debt.dueDate);

  return (
    <Card
      onPress={onPress}
      padded={false}
      blur={false}
      tone="clear"
      accessibilityLabel={`${debt.debtorName ?? 'Debt'}, ${formatMoney(debt.balance, currency)}`}
    >
      <View style={[styles.row, narrow ? styles.rowNarrow : null]}>
        <Avatar name={debt.debtorName} />

        <View style={styles.rowBody}>
          <View style={styles.rowTop}>
            <Text style={styles.title} numberOfLines={1}>
              {debt.debtorName ?? 'Unknown'}
            </Text>
            <Text style={styles.amount}>{formatMoney(debt.balance, currency)}</Text>
          </View>

          <View style={styles.rowMiddle}>
            <Text style={styles.meta} numberOfLines={1}>
              {debt.note ? debt.note : `of ${formatMoney(debt.amount, currency)}`}
            </Text>
            <DebtStatusChip status={debt.status} isOverdue={debt.isOverdue} />
          </View>

          <View style={styles.progressTrack}>
            <LinearGradient
              colors={settled ? ['#6FE3C1', '#0E9F8A'] : gradients.lagoon}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={[styles.progressFill, { width: `${Math.min(100, ratio * 100)}%` }]}
            />
          </View>

          <View style={styles.rowBottom}>
            <Text style={[styles.due, debt.isOverdue && !settled ? styles.dueOverdue : null]}>
              {timing}
            </Text>
            {paid > 0 ? (
              <Text style={styles.paid}>Paid {formatMoney(debt.paidAmount, currency)}</Text>
            ) : null}
          </View>
        </View>

        {narrow ? null : (
          <ChevronRight size={18} color={colors.textFaint} strokeWidth={2} style={styles.chevron} />
        )}
      </View>
    </Card>
  );
}

export function DebtorRow({ debtor, onPress }: { debtor: Debtor; onPress: () => void }): React.JSX.Element {
  const { currency } = useAuth();
  const { width } = useWindowDimensions();
  const narrow = width < 360;
  const outstanding = parseMoney(debtor.outstandingAmount);
  const overdue = debtor.overdueCount ?? 0;

  return (
    <Card
      onPress={onPress}
      padded={false}
      blur={false}
      tone="clear"
      accessibilityLabel={`${debtor.name}, ${formatMoney(debtor.outstandingAmount ?? '0.00', currency)} outstanding`}
    >
      <View style={[styles.row, narrow ? styles.rowNarrow : null]}>
        <Avatar name={debtor.name} />
        <View style={styles.rowBody}>
          <View style={styles.rowTop}>
            <Text style={styles.title} numberOfLines={1}>
              {debtor.name}
            </Text>
            <Text style={[styles.amount, outstanding <= 0 ? styles.settledAmount : null]}>
              {formatMoney(debtor.outstandingAmount ?? '0.00', currency)}
            </Text>
          </View>
          <View style={styles.rowMiddle}>
            <Text style={styles.meta} numberOfLines={1}>
              {debtor.debtCount === 1 ? '1 debt' : `${debtor.debtCount ?? 0} debts`}
              {!narrow && debtor.phone ? `  ·  ${debtor.phone}` : ''}
            </Text>
            {overdue > 0 ? (
              <StatusChip label={`${overdue} overdue`} tone="overdue" />
            ) : outstanding <= 0 ? (
              <StatusChip label="Clear" tone="settled" />
            ) : null}
          </View>
        </View>
        {narrow ? null : (
          <ChevronRight size={18} color={colors.textFaint} strokeWidth={2} style={styles.chevron} />
        )}
      </View>
    </Card>
  );
}

const METHOD_ICONS: Record<PaymentMethod, React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>> = {
  cash: Banknote,
  gcash: Smartphone,
  maya: Smartphone,
  bank: Landmark,
  other: Wallet,
};

export function PaymentRow({
  payment,
  onUndo,
  undoing = false,
}: {
  payment: Payment;
  onUndo?: () => void;
  undoing?: boolean;
}): React.JSX.Element {
  const { currency } = useAuth();
  const { width } = useWindowDimensions();
  const narrow = width < 360;
  const MethodIcon = METHOD_ICONS[payment.method] ?? Wallet;

  return (
    <View style={styles.paymentRow}>
      <View style={styles.paymentIcon}>
        <MethodIcon size={17} color={colors.primary} strokeWidth={1.9} />
      </View>
      <View style={styles.paymentLeft}>
        <View style={[styles.paymentTop, narrow ? styles.paymentTopNarrow : null]}>
          <Text style={styles.paymentAmount}>{formatMoney(payment.amount, currency)}</Text>
          <Text style={styles.paymentMeta}>
            {PAYMENT_METHOD_LABELS[payment.method] ?? payment.method}
            {'  ·  '}
            {formatDateOnly(payment.paidAt) ?? payment.paidAt}
          </Text>
        </View>
        {payment.note ? (
          <Text style={styles.paymentNote}>
            {payment.note === SETTLEMENT_NOTE ? 'Settlement entry' : payment.note}
          </Text>
        ) : null}
      </View>
      {onUndo ? (
        <Text
          accessibilityRole="button"
          onPress={() => {
            if (undoing) return;
            tapHaptic();
            onUndo();
          }}
          style={[styles.undo, undoing ? styles.undoDisabled : null]}
        >
          {undoing ? 'Undoing…' : 'Undo'}
          {!undoing ? <Undo2 size={12} color={colors.danger} strokeWidth={2.2} /> : null}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md, padding: spacing.md + 2 },
  rowNarrow: { gap: spacing.sm },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.72)',
  },
  avatarText: { fontFamily: fonts.bold, fontSize: 13.5 },
  rowBody: { flex: 1, gap: 6 },
  rowTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  rowMiddle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  rowBottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  title: { fontFamily: fonts.bold, fontSize: 15, color: colors.text, flex: 1, letterSpacing: -0.15 },
  amount: {
    fontFamily: fonts.bold,
    fontSize: 14.5,
    color: colors.text,
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.2,
  },
  settledAmount: { color: colors.success },
  meta: { fontFamily: fonts.regular, fontSize: 12.5, color: colors.textMuted, flexShrink: 1 },
  due: { fontFamily: fonts.medium, fontSize: 11.5, color: colors.textMuted },
  dueOverdue: { color: colors.danger, fontFamily: fonts.semibold },
  paid: { fontFamily: fonts.regular, fontSize: 11.5, color: colors.textMuted },
  progressTrack: {
    height: 5,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.52)',
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(8, 30, 38, 0.05)',
  },
  progressFill: { height: '100%', borderRadius: radii.pill },
  chevron: { marginTop: 13 },
  paymentRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.65)',
    backgroundColor: 'rgba(255, 255, 255, 0.46)',
    ...shadows.soft,
  },
  paymentIcon: {
    width: 38,
    height: 38,
    borderRadius: radii.pill,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  paymentLeft: { flex: 1, gap: 3 },
  paymentTop: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: spacing.sm },
  paymentTopNarrow: { flexDirection: 'column', alignItems: 'flex-start', gap: 2 },
  paymentAmount: {
    fontFamily: fonts.bold,
    fontSize: 14.5,
    color: colors.success,
    fontVariant: ['tabular-nums'],
  },
  paymentMeta: { fontFamily: fonts.regular, fontSize: 11.5, color: colors.textMuted },
  paymentNote: { fontFamily: fonts.regular, fontSize: 12.5, color: colors.textMuted, lineHeight: 17 },
  undo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    fontFamily: fonts.semibold,
    fontSize: 12,
    color: colors.danger,
    paddingVertical: 3,
  },
  undoDisabled: { opacity: 0.5 },
});
