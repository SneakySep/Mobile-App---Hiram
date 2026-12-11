/**
 * Debt detail. Loads GET /debts/:id (which carries the payment history), lets
 * the user record a payment against the remaining balance, settle or reopen the
 * debt, and delete it. Money math stays on the server; the client only formats.
 *
 * Payment and settle flows live in bottom sheets so the detail page stays calm
 * and the primary action is always obvious.
 */

import React from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ApiError } from '@/api/client';
import { Button, Card } from '@/components/Button';
import { Field } from '@/components/Field';
import { HeroSheen } from '@/components/Glass';
import { DebtStatusChip } from '@/components/StatusChip';
import { DetailRow, Section } from '@/components/Section';
import { PaymentRow } from '@/components/Rows';
import { ActionText, BackButton, Screen, ScreenHeader } from '@/components/Screen';
import { Sheet } from '@/components/Sheet';
import { DetailSkeleton } from '@/components/Skeleton';
import { ProgressBar, fittedMoneySize } from '@/components/Stats';
import { Text } from '@/components/Text';
import {
  CircleCheck,
  Ellipsis,
  Plus,
  RotateCcw,
  Trash,
  TriangleAlert,
} from '@/components/icons';
import {
  useDebt,
  useDeleteDebt,
  useRecordPayment,
  useReopenDebt,
  useSettleDebt,
  useUndoPayment,
} from '@/api/queries';
import { useAuth } from '@/auth/AuthContext';
import { confirmAction, notify } from '@/lib/dialogs';
import { errorHaptic, successHaptic, tapHaptic } from '@/lib/haptics';
import { notFoundError } from '@/lib/errors';
import { formatDateOnly, formatMoney, parseMoney, relativeDueLabel } from '@/lib/format';
import { amount as validateAmount, blankToNull, normalizeAmount } from '@/lib/validation';
import { PAYMENT_METHOD_LABELS, SETTLEMENT_NOTE, type PaymentMethod } from '@/api/types';
import { Segmented } from '@/components/Choice';
import { colors, fonts, gradients, layout, radii, shadows, spacing } from '@/theme';

const METHOD_OPTIONS = (Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[]).map((value) => ({
  value,
  label: PAYMENT_METHOD_LABELS[value],
}));

export default function DebtDetailScreen(): React.JSX.Element {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const debtId = Number.parseInt(String(id ?? ''), 10);
  const validId = Number.isFinite(debtId);

  const { currency } = useAuth();
  const { data: debt, isLoading, error, refetch, isRefetching } = useDebt(validId ? debtId : null);
  const recordPayment = useRecordPayment(debtId);
  const undoPayment = useUndoPayment();
  const settle = useSettleDebt();
  const reopen = useReopenDebt();
  const remove = useDeleteDebt();

  const [paymentOpen, setPaymentOpen] = React.useState(false);
  const [settleOpen, setSettleOpen] = React.useState(false);
  const [actionsOpen, setActionsOpen] = React.useState(false);

  const [payAmount, setPayAmount] = React.useState('');
  const [method, setMethod] = React.useState<PaymentMethod>('cash');
  const [payNote, setPayNote] = React.useState('');
  const [payError, setPayError] = React.useState<string | null>(null);
  const [settleMethod, setSettleMethod] = React.useState<PaymentMethod>('cash');
  const [settleError, setSettleError] = React.useState<string | null>(null);

  const payments = debt?.payments ?? [];
  const total = debt ? parseMoney(debt.amount) : 0;
  const paid = debt ? parseMoney(debt.paidAmount) : 0;
  const balance = debt ? parseMoney(debt.balance) : 0;
  const progress = total > 0 ? paid / total : 0;
  const settled = debt?.status === 'settled';
  const fullyPaid = total > 0 && paid + 0.005 >= total;
  const canPay = debt !== undefined && debt.status !== 'settled' && balance > 0.005;
  const hasSettlementMarker = payments.some((payment) => payment.note === SETTLEMENT_NOTE);
  const canReopen = settled && (hasSettlementMarker || !fullyPaid);
  const settledOn = debt?.settledAt ? formatDateOnly(debt.settledAt) : null;
  const headerTiming = settled
    ? settledOn
      ? `Settled ${settledOn}`
      : 'Settled'
    : debt
      ? relativeDueLabel(debt.dueDate)
      : null;
  const heroTiming = settled
    ? 'Paid in full'
    : debt?.dueDate
      ? `Due ${formatDateOnly(debt.dueDate) ?? debt.dueDate}`
      : 'No due date';

  const { width: viewportWidth } = useWindowDimensions();
  const balanceText = formatMoney(debt?.balance ?? '0.00', currency);
  const balanceContentWidth =
    Math.min(viewportWidth, layout.maxContentWidth) - layout.screenPadding * 2 - spacing.xl * 2;
  const balanceSize = fittedMoneySize(balanceText, balanceContentWidth, 36);

  const openPaymentSheet = (): void => {
    setPayError(null);
    setPaymentOpen(true);
  };

  const closePaymentSheet = (): void => {
    setPaymentOpen(false);
    setPayError(null);
  };

  const openSettleSheet = (): void => {
    setActionsOpen(false);
    setSettleError(null);
    setSettleMethod('cash');
    setSettleOpen(true);
  };

  const onAddPayment = async (): Promise<void> => {
    if (!debt) return;
    const issue = validateAmount(payAmount, { required: true, max: Number(debt.balance) });
    if (issue) {
      setPayError(issue);
      errorHaptic();
      return;
    }
    setPayError(null);
    try {
      await recordPayment.mutateAsync({
        amount: normalizeAmount(payAmount),
        method,
        note: blankToNull(payNote),
      });
      setPayAmount('');
      setPayNote('');
      setPaymentOpen(false);
      successHaptic();
    } catch (err) {
      errorHaptic();
      if (err instanceof ApiError) setPayError(err.firstFieldMessage ?? err.message);
    }
  };

  const onSettle = async (): Promise<void> => {
    if (!debt) return;
    setSettleError(null);
    try {
      await settle.mutateAsync({ id: debt.id, method: settleMethod });
      setSettleOpen(false);
      successHaptic();
    } catch (err) {
      errorHaptic();
      setSettleError(err instanceof ApiError ? err.message : 'Please try again.');
    }
  };

  const confirmReopen = async (): Promise<void> => {
    if (!debt) return;
    setActionsOpen(false);

    const confirmed = await confirmAction({
      title: 'Reopen this debt?',
      message: hasSettlementMarker
        ? 'The automatic settlement entry will be removed and the remaining balance will be collectible again.'
        : 'This debt will move back into the open ledger.',
      confirmLabel: 'Reopen',
    });

    if (!confirmed) return;

    try {
      await reopen.mutateAsync(debt.id);
      successHaptic();
      notify(
        'Debt reopened',
        hasSettlementMarker
          ? 'The settlement entry was removed. The balance is collectible again.'
          : 'The debt is back in the open ledger.',
      );
    } catch (err) {
      errorHaptic();
      notify('Could not reopen debt', err instanceof ApiError ? err.message : 'Please try again.');
    }
  };

  const runAction = async (action: () => Promise<unknown>, errorTitle: string): Promise<void> => {
    try {
      await action();
      successHaptic();
    } catch (err) {
      errorHaptic();
      notify(errorTitle, err instanceof ApiError ? err.message : 'Please try again.');
    }
  };

  const confirmDelete = async (): Promise<void> => {
    if (!debt) return;
    setActionsOpen(false);

    const confirmed = await confirmAction({
      title: 'Delete this debt?',
      message: `${debt.debtorName ?? 'This'} will lose this record. You can restore it from Recently deleted.`,
      confirmLabel: 'Delete',
      destructive: true,
    });

    if (!confirmed) return;

    try {
      await remove.mutateAsync(debt.id);
      router.dismissTo('/(tabs)/debts');
    } catch (err) {
      errorHaptic();
      notify('Could not delete debt', err instanceof ApiError ? err.message : 'Please try again.');
    }
  };

  return (
    <Screen
      scroll
      backdrop="detail"
      loading={isLoading && !debt}
      skeleton={<DetailSkeleton />}
      error={
        !validId
          ? notFoundError('This debt could not be found. The link may be out of date.')
          : debt
            ? undefined
            : error
      }
      onRetry={() => void refetch()}
      refreshing={isRefetching}
      onRefresh={() => void refetch()}
      header={
        <ScreenHeader
          title={debt?.debtorName ?? 'Debt'}
          subtitle={headerTiming}
          left={<BackButton onPress={() => router.back()} />}
          right={
            debt ? (
              <ActionText label="Edit" onPress={() => router.push(`/debt/edit?id=${debt.id}`)} />
            ) : undefined
          }
        />
      }
      footer={
        debt ? (
          <View style={styles.footerRow}>
            {canPay || canReopen ? (
              <Button
                label={canPay ? 'Record payment' : 'Reopen debt'}
                leftIcon={
                  canPay ? (
                    <Plus size={17} color={colors.primaryText} strokeWidth={2.2} />
                  ) : (
                    <RotateCcw size={16} color={colors.primaryText} strokeWidth={2.2} />
                  )
                }
                onPress={canPay ? openPaymentSheet : () => void confirmReopen()}
                loading={!canPay && reopen.isPending}
                style={styles.footerBtn}
              />
            ) : (
              <View style={styles.footerHint}>
                <CircleCheck size={17} color={colors.success} strokeWidth={2} />
                <Text style={styles.footerHintText}>Fully paid. Undo a payment to reopen.</Text>
              </View>
            )}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="More debt actions"
              onPress={() => {
                tapHaptic();
                setActionsOpen(true);
              }}
              style={({ pressed }) => [styles.moreButton, pressed ? styles.morePressed : null]}
            >
              <Ellipsis size={20} color={colors.text} strokeWidth={2} />
            </Pressable>
          </View>
        ) : null
      }
    >
      {debt ? (
        <>
          <View style={styles.balanceShadow}>
            <LinearGradient
              colors={gradients.hero}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.balanceCard}
            >
              <HeroSheen />
              <View style={styles.balanceOrb} />
              <View style={styles.balanceOrbMint} />
              <View style={styles.balanceTop}>
                <Text style={styles.balanceLabel}>Remaining</Text>
                <DebtStatusChip status={debt.status} isOverdue={debt.isOverdue} />
              </View>
              <Text
                style={[
                  styles.balanceValue,
                  { fontSize: balanceSize, lineHeight: balanceSize + 6 },
                ]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.7}
              >
                {balanceText}
              </Text>
              <Text style={styles.balanceMeta}>
                {formatMoney(debt.paidAmount, currency)} paid of {formatMoney(debt.amount, currency)}
              </Text>
              <ProgressBar ratio={progress} tone="light" />
              <View style={styles.balanceFooter}>
                <Text style={styles.balanceDue}>{heroTiming}</Text>
                <Text style={styles.balanceDue}>Opened {formatDateOnly(debt.createdAt) ?? '—'}</Text>
              </View>
            </LinearGradient>
          </View>

          <Section title="Details">
            <Card style={styles.gap} tone="strong">
              <DetailRow label="Person" value={debt.debtorName} />
              <DetailRow
                label="Phone"
                value={debt.debtorPhone}
                tone={debt.debtorPhone ? 'default' : 'muted'}
              />
              <DetailRow label="Original amount" value={formatMoney(debt.amount, currency)} />
              <DetailRow label="Paid so far" value={formatMoney(debt.paidAmount, currency)} />
              <DetailRow
                label="Due date"
                value={debt.dueDate ? formatDateOnly(debt.dueDate) : null}
                tone={debt.dueDate ? 'default' : 'muted'}
              />
              {settled ? (
                <DetailRow
                  label="Settled on"
                  value={settledOn}
                  tone={settledOn ? 'default' : 'muted'}
                />
              ) : null}
              <DetailRow label="Note" value={debt.note} tone={debt.note ? 'default' : 'muted'} />
            </Card>
          </Section>

          <Section title={`Payments (${payments.length})`}>
            {payments.length === 0 ? (
              <Card tone="clear" blur={false}>
                <View style={styles.emptyPayments}>
                  <View style={styles.emptyPaymentsIcon}>
                    <CircleCheck size={20} color={colors.primary} strokeWidth={1.9} />
                  </View>
                  <View style={styles.emptyPaymentsText}>
                    <Text style={styles.emptyPaymentsTitle}>No payments yet</Text>
                    <Text style={styles.emptyPaymentsBody}>
                      Record a payment whenever you receive money against this debt.
                    </Text>
                  </View>
                </View>
              </Card>
            ) : (
              payments.map((payment) => (
                <PaymentRow
                  key={payment.id}
                  payment={payment}
                  onUndo={() =>
                    void runAction(
                      () => undoPayment.mutateAsync(payment.id),
                      'Could not undo payment',
                    )
                  }
                  undoing={undoPayment.isPending && undoPayment.variables === payment.id}
                />
              ))
            )}
          </Section>

          <Sheet
            visible={paymentOpen}
            onClose={closePaymentSheet}
            title="Record a payment"
            subtitle={`Remaining ${formatMoney(debt.balance, currency)}`}
            footer={
              <Button
                label={recordPayment.isPending ? 'Saving…' : 'Save payment'}
                onPress={() => void onAddPayment()}
                loading={recordPayment.isPending}
                disabled={recordPayment.isPending}
                fullWidth
              />
            }
          >
            <View style={styles.quickAmounts}>
              <Button
                label="Full balance"
                variant="soft"
                size="sm"
                onPress={() => setPayAmount(debt.balance)}
              />
              <Button
                label="Half balance"
                variant="soft"
                size="sm"
                onPress={() => setPayAmount((parseMoney(debt.balance) / 2).toFixed(2))}
              />
            </View>

            <Field
              label="Amount"
              value={payAmount}
              onChangeText={setPayAmount}
              error={payError}
              keyboardType="decimal-pad"
              adornment={currency}
              placeholder="0.00"
              autoFocus
            />

            <View style={styles.methodBlock}>
              <Text style={styles.sheetLabel}>Payment method</Text>
              <Segmented options={METHOD_OPTIONS} value={method} onChange={setMethod} size="md" />
            </View>

            <Field label="Note" value={payNote} onChangeText={setPayNote} placeholder="Optional" />
          </Sheet>

          <Sheet
            visible={settleOpen}
            onClose={() => setSettleOpen(false)}
            title="Settle in full"
            subtitle={`${formatMoney(debt.balance, currency)} will be recorded as paid.`}
            footer={
              <Button
                label={settle.isPending ? 'Settling…' : 'Settle debt'}
                onPress={() => void onSettle()}
                loading={settle.isPending}
                disabled={settle.isPending}
                fullWidth
              />
            }
          >
            <View style={styles.settleHero}>
              <View style={styles.settleIcon}>
                <CircleCheck size={22} color={colors.success} strokeWidth={2} />
              </View>
              <View style={styles.settleText}>
                <Text style={styles.settleTitle}>Ready to close this debt?</Text>
                <Text style={styles.settleBody}>
                  The remaining balance will be marked as paid in full. You can reopen it later if needed.
                </Text>
              </View>
            </View>

            <View style={styles.methodBlock}>
              <Text style={styles.sheetLabel}>Payment method</Text>
              <Segmented options={METHOD_OPTIONS} value={settleMethod} onChange={setSettleMethod} size="md" />
            </View>

            {settleError ? (
              <View style={styles.errorNotice}>
                <TriangleAlert size={16} color={colors.danger} strokeWidth={2} />
                <Text style={styles.errorNoticeText}>{settleError}</Text>
              </View>
            ) : null}
          </Sheet>

          <Sheet
            visible={actionsOpen}
            onClose={() => setActionsOpen(false)}
            title="Debt actions"
            subtitle={`${debt.debtorName ?? 'This debt'} · ${formatMoney(debt.balance, currency)} remaining`}
          >
            <View style={styles.actionList}>
              {canPay ? (
                <ActionRow
                  icon={CircleCheck}
                  label="Settle in full"
                  detail="Record the remaining balance as paid."
                  onPress={openSettleSheet}
                />
              ) : canReopen ? (
                <ActionRow
                  icon={RotateCcw}
                  label="Reopen debt"
                  detail={
                    hasSettlementMarker
                      ? 'Remove the settlement entry and collect the balance again.'
                      : 'Move this debt back into the open ledger.'
                  }
                  onPress={() => void confirmReopen()}
                />
              ) : null}
              {canPay || canReopen ? <View style={styles.actionSeparator} /> : null}
              <ActionRow
                icon={Trash}
                label="Delete debt"
                detail="Move this record to Recently deleted."
                danger
                onPress={() => {
                  setActionsOpen(false);
                  setTimeout(() => void confirmDelete(), 180);
                }}
              />
            </View>
          </Sheet>
        </>
      ) : null}
    </Screen>
  );
}

function ActionRow({
  icon: Icon,
  label,
  detail,
  danger = false,
  onPress,
}: {
  icon: React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;
  label: string;
  detail: string;
  danger?: boolean;
  onPress: () => void;
}): React.JSX.Element {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        tapHaptic();
        onPress();
      }}
      style={({ pressed }) => [styles.actionRow, pressed ? styles.actionRowPressed : null]}
    >
      <View style={[styles.actionIcon, danger ? styles.actionIconDanger : null]}>
        <Icon size={19} color={danger ? colors.danger : colors.primary} strokeWidth={1.9} />
      </View>
      <View style={styles.actionText}>
        <Text style={[styles.actionLabel, danger ? styles.actionLabelDanger : null]}>{label}</Text>
        <Text style={styles.actionDetail}>{detail}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  gap: { gap: spacing.md },
  footerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  footerBtn: { flex: 1 },
  footerHint: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.sm,
  },
  footerHintText: {
    fontFamily: fonts.medium,
    fontSize: 12.5,
    color: colors.textMuted,
    lineHeight: 18,
  },
  moreButton: {
    width: 52,
    height: 52,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.85)',
    backgroundColor: 'rgba(255, 255, 255, 0.6)',
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.soft,
  },
  morePressed: { opacity: 0.7, transform: [{ scale: 0.96 }] },
  balanceShadow: {
    borderRadius: radii.xl,
    ...shadows.floating,
  },
  balanceCard: {
    borderRadius: radii.xl,
    padding: spacing.xl,
    gap: spacing.sm,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.22)',
  },
  balanceOrb: {
    position: 'absolute',
    width: 240,
    height: 240,
    borderRadius: 120,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    top: -130,
    right: -76,
  },
  balanceOrbMint: {
    position: 'absolute',
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: 'rgba(111, 227, 193, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(111, 227, 193, 0.16)',
    bottom: -92,
    left: -40,
  },
  balanceTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  balanceLabel: {
    fontFamily: fonts.bold,
    fontSize: 10.5,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    color: 'rgba(255, 255, 255, 0.68)',
  },
  balanceValue: {
    fontFamily: fonts.displayBold,
    fontSize: 36,
    lineHeight: 42,
    letterSpacing: -1,
    color: colors.primaryText,
    fontVariant: ['tabular-nums'],
    marginTop: spacing.sm,
  },
  balanceMeta: {
    fontFamily: fonts.regular,
    fontSize: 12.5,
    color: 'rgba(255, 255, 255, 0.68)',
    fontVariant: ['tabular-nums'],
  },
  balanceFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginTop: spacing.sm,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.14)',
  },
  balanceDue: { fontFamily: fonts.medium, fontSize: 11.5, color: 'rgba(255, 255, 255, 0.7)' },
  emptyPayments: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  emptyPaymentsIcon: {
    width: 40,
    height: 40,
    borderRadius: radii.pill,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyPaymentsText: { flex: 1, gap: 2 },
  emptyPaymentsTitle: { fontFamily: fonts.semibold, fontSize: 14, color: colors.text },
  emptyPaymentsBody: { fontFamily: fonts.regular, fontSize: 12.5, color: colors.textMuted, lineHeight: 18 },
  quickAmounts: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
  methodBlock: { gap: spacing.sm },
  sheetLabel: {
    fontFamily: fonts.bold,
    fontSize: 10.5,
    color: colors.textMuted,
    letterSpacing: 1,
    textTransform: 'uppercase',
    paddingHorizontal: 2,
  },
  settleHero: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radii.md,
    backgroundColor: 'rgba(8, 122, 91, 0.07)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.62)',
  },
  settleIcon: {
    width: 44,
    height: 44,
    borderRadius: radii.pill,
    backgroundColor: colors.successSoft,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  settleText: { flex: 1, gap: 3 },
  settleTitle: { fontFamily: fonts.bold, fontSize: 15, color: colors.text },
  settleBody: { fontFamily: fonts.regular, fontSize: 13, color: colors.textMuted, lineHeight: 19 },
  errorNotice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.dangerSoft,
    borderWidth: 1,
    borderColor: 'rgba(201, 54, 43, 0.18)',
  },
  errorNoticeText: { flex: 1, fontFamily: fonts.medium, fontSize: 12.5, color: colors.danger, lineHeight: 18 },
  actionList: { gap: spacing.xs },
  actionRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm },
  actionRowPressed: { opacity: 0.65 },
  actionIcon: {
    width: 44,
    height: 44,
    borderRadius: radii.pill,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionIconDanger: { backgroundColor: colors.dangerSoft },
  actionText: { flex: 1, gap: 2 },
  actionLabel: { fontFamily: fonts.bold, fontSize: 14.5, color: colors.text },
  actionLabelDanger: { color: colors.danger },
  actionDetail: { fontFamily: fonts.regular, fontSize: 12.5, color: colors.textMuted, lineHeight: 18 },
  actionSeparator: { height: 1, backgroundColor: colors.hairline, marginVertical: spacing.sm, marginLeft: 56 },
});
