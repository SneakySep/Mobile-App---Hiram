/**
 * Edit a debt's amount, due date, or note (PUT /debts/:id). Reached from the
 * debt detail header. Drafts override the loaded values, so the screen does
 * not need a state-sync effect. The server still enforces the hard rule that
 * the amount cannot drop below what has already been paid.
 */

import React from 'react';
import { StyleSheet } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ApiError } from '@/api/client';
import { Button, Card } from '@/components/Button';
import { CalendarSheet } from '@/components/CalendarSheet';
import { DateField } from '@/components/DateField';
import { ErrorBanner } from '@/components/Feedback';
import { Field } from '@/components/Field';
import { BackButton, Screen, ScreenHeader } from '@/components/Screen';
import { FormSkeleton } from '@/components/Skeleton';
import { useDebt, useUpdateDebt } from '@/api/queries';
import { useAuth } from '@/auth/AuthContext';
import { notFoundError } from '@/lib/errors';
import { errorHaptic, successHaptic } from '@/lib/haptics';
import { formatMoney, parseMoney } from '@/lib/format';
import {
  amount as validateAmount,
  blankToNull,
  dateOnly as validateDate,
  maxLength,
  mergeErrors,
  normalizeAmount,
  type FieldErrors,
} from '@/lib/validation';
import { spacing } from '@/theme';

export default function EditDebtScreen(): React.JSX.Element {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const debtId = Number.parseInt(String(id ?? ''), 10);
  const validId = Number.isFinite(debtId);

  const { currency } = useAuth();
  const { data: debt, isLoading, error, refetch } = useDebt(validId ? debtId : null);
  const updateDebt = useUpdateDebt(validId ? debtId : -1);

  const [amountDraft, setAmountDraft] = React.useState<string | null>(null);
  const [dueDateDraft, setDueDateDraft] = React.useState<string | null>(null);
  const [noteDraft, setNoteDraft] = React.useState<string | null>(null);
  const [errors, setErrors] = React.useState<FieldErrors>({});
  const [calendarOpen, setCalendarOpen] = React.useState(false);

  const amount = amountDraft ?? debt?.amount ?? '';
  const dueDate = dueDateDraft ?? debt?.dueDate ?? '';
  const note = noteDraft ?? debt?.note ?? '';

  const dirty = amountDraft !== null || dueDateDraft !== null || noteDraft !== null;

  const onSubmit = async (): Promise<void> => {
    const local: FieldErrors = {};

    const amountIssue = validateAmount(amount, { required: true });
    if (amountIssue) {
      local.amount = amountIssue;
    } else if (debt && parseMoney(amount) + 0.009 < parseMoney(debt.paidAmount)) {
      local.amount = `Amount cannot be less than the ${formatMoney(debt.paidAmount, currency)} already paid.`;
    }

    const dateIssue = validateDate(dueDate);
    if (dateIssue) local.dueDate = dateIssue;

    const noteIssue = maxLength(note, 500, 'Note');
    if (noteIssue) local.note = noteIssue;

    setErrors(local);
    if (Object.keys(local).length > 0) return;

    try {
      await updateDebt.mutateAsync({
        amount: normalizeAmount(amount),
        dueDate: blankToNull(dueDate),
        note: blankToNull(note),
      });
      successHaptic();
      router.back();
    } catch (err) {
      errorHaptic();
      if (err instanceof ApiError) setErrors(mergeErrors(local, err.fields));
    }
  };

  return (
    <Screen
      backdrop="detail"
      loading={isLoading && !debt}
      skeleton={<FormSkeleton />}
      error={
        !validId
          ? notFoundError('This debt could not be found. The link may be out of date.')
          : debt
            ? undefined
            : error
      }
      onRetry={() => void refetch()}
      header={
        <ScreenHeader
          eyebrow="Edit entry"
          title="Edit debt"
          subtitle={debt?.debtorName ?? null}
          left={<BackButton onPress={() => router.back()} />}
        />
      }
      footer={
        debt ? (
          <Button
            label={updateDebt.isPending ? 'Saving…' : 'Save changes'}
            onPress={() => void onSubmit()}
            loading={updateDebt.isPending}
            disabled={!dirty || updateDebt.isPending}
            fullWidth
          />
        ) : undefined
      }
    >
      <Card style={styles.gap} tone="strong">
        <ErrorBanner
          error={updateDebt.error}
          title="Could not save this debt"
          onDismiss={() => updateDebt.reset()}
        />

        <Field
          label="Amount"
          value={amount}
          onChangeText={setAmountDraft}
          error={errors.amount ?? null}
          keyboardType="decimal-pad"
          adornment={currency}
          placeholder="0.00"
          hint={
            debt
              ? `${formatMoney(debt.paidAmount, currency)} already paid. The amount cannot go below this.`
              : null
          }
        />

        <DateField
          label="Due date"
          value={dueDate}
          error={errors.dueDate ?? null}
          hint="Optional · tap to choose a date"
          onPress={() => setCalendarOpen(true)}
          onClear={() => setDueDateDraft('')}
        />

        <Field
          label="Note"
          value={note}
          onChangeText={setNoteDraft}
          error={errors.note ?? null}
          multiline
          placeholder="Optional"
        />
      </Card>

      {calendarOpen ? (
        <CalendarSheet
          value={dueDate}
          onClose={() => setCalendarOpen(false)}
          onSelect={(value) => {
            setDueDateDraft(value);
            setErrors((prev) => ({ ...prev, dueDate: '' }));
            setCalendarOpen(false);
          }}
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  gap: { gap: spacing.md },
});
