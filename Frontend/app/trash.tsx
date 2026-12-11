/**
 * Recycle bin. Every delete in Hiram is a soft delete, so people and debts can
 * be restored here. Debts that were removed together with a person appear under
 * that person, not in the debt list.
 */

import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Button, Card } from '@/components/Button';
import { BackButton, Screen, ScreenHeader } from '@/components/Screen';
import { Section } from '@/components/Section';
import { SectionSkeleton } from '@/components/Skeleton';
import { Text } from '@/components/Text';
import { Trash } from '@/components/icons';
import { useRestoreDebt, useRestoreDebtor, useTrash } from '@/api/queries';
import { useAuth } from '@/auth/AuthContext';
import { notify } from '@/lib/dialogs';
import { errorHaptic, successHaptic } from '@/lib/haptics';
import { formatDateOnly, formatMoney } from '@/lib/format';
import { colors, fonts, radii, spacing } from '@/theme';
import type { Debt, Debtor } from '@/api/types';

export default function TrashScreen(): React.JSX.Element {
  const router = useRouter();
  const { currency } = useAuth();
  const { data, isLoading, error, refetch, isRefetching } = useTrash();
  const restoreDebtor = useRestoreDebtor();
  const restoreDebt = useRestoreDebt();

  const people = data?.debtors ?? [];
  const debts = data?.debts ?? [];
  const empty = !isLoading && people.length === 0 && debts.length === 0;

  const onRestorePerson = async (person: Debtor): Promise<void> => {
    try {
      const result = await restoreDebtor.mutateAsync(person.id);
      successHaptic();
      const debtNote =
        result.debtsRestored > 0
          ? ` ${result.debtsRestored} debt${result.debtsRestored === 1 ? '' : 's'} came back with them.`
          : '';
      notify('Person restored', `${person.name} is back in your ledger.${debtNote}`);
    } catch (err) {
      errorHaptic();
      notify('Could not restore this person', err instanceof Error ? err.message : 'Please try again.');
    }
  };

  const onRestoreDebt = async (debt: Debt): Promise<void> => {
    try {
      await restoreDebt.mutateAsync(debt.id);
      successHaptic();
      notify('Debt restored', `${debt.debtorName ?? 'This debt'} is back in your ledger.`);
    } catch (err) {
      errorHaptic();
      notify('Could not restore this debt', err instanceof Error ? err.message : 'Please try again.');
    }
  };

  return (
    <Screen
      backdrop="detail"
      loading={isLoading && !data}
      skeleton={<SectionSkeleton rows={4} />}
      error={data ? undefined : error}
      onRetry={() => void refetch()}
      refreshing={isRefetching}
      onRefresh={() => void refetch()}
      header={
        <ScreenHeader
          eyebrow="Recycle bin"
          title="Recently deleted"
          subtitle="Restore anything you removed by mistake."
          left={<BackButton onPress={() => router.back()} />}
        />
      }
    >
      {empty ? (
        <Card tone="clear" blur={false}>
          <View style={styles.empty}>
            <View style={styles.emptyIcon}>
              <Trash size={22} color={colors.primary} strokeWidth={1.8} />
            </View>
            <Text style={styles.emptyTitle}>Nothing here yet</Text>
            <Text style={styles.emptyBody}>
              Deleted people and debts stay here until you restore them, so a wrong tap is always
              reversible.
            </Text>
          </View>
        </Card>
      ) : null}

      {people.length > 0 ? (
        <Section title={`People (${people.length})`}>
          <Card padded={false} tone="strong">
            {people.map((person, index) => (
              <React.Fragment key={person.id}>
                {index > 0 ? <View style={styles.separator} /> : null}
                <View style={styles.row}>
                  <View style={styles.rowText}>
                    <Text style={styles.rowTitle} numberOfLines={1}>
                      {person.name}
                    </Text>
                    <Text style={styles.rowDetail}>
                      {debtCountLabel(person.deletedDebtCount ?? 0)} · deleted{' '}
                      {formatDateOnly(person.deletedAt)}
                    </Text>
                  </View>
                  <Button
                    label="Restore"
                    size="sm"
                    variant="soft"
                    onPress={() => void onRestorePerson(person)}
                    loading={restoreDebtor.isPending && restoreDebtor.variables === person.id}
                    disabled={restoreDebtor.isPending || restoreDebt.isPending}
                  />
                </View>
              </React.Fragment>
            ))}
          </Card>
        </Section>
      ) : null}

      {debts.length > 0 ? (
        <Section title={`Debts (${debts.length})`}>
          <Card padded={false} tone="strong">
            {debts.map((debt, index) => (
              <React.Fragment key={debt.id}>
                {index > 0 ? <View style={styles.separator} /> : null}
                <View style={styles.row}>
                  <View style={styles.rowText}>
                    <Text style={styles.rowTitle} numberOfLines={1}>
                      {debt.debtorName ?? 'Debt'}
                    </Text>
                    <Text style={styles.rowDetail}>
                      {formatMoney(debt.amount, currency)} · deleted {formatDateOnly(debt.deletedAt)}
                    </Text>
                  </View>
                  <Button
                    label="Restore"
                    size="sm"
                    variant="soft"
                    onPress={() => void onRestoreDebt(debt)}
                    loading={restoreDebt.isPending && restoreDebt.variables === debt.id}
                    disabled={restoreDebtor.isPending || restoreDebt.isPending}
                  />
                </View>
              </React.Fragment>
            ))}
          </Card>
        </Section>
      ) : null}
    </Screen>
  );
}

function debtCountLabel(count: number): string {
  if (count === 0) return 'No debts';
  return `${count} debt${count === 1 ? '' : 's'}`;
}

const styles = StyleSheet.create({
  empty: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.md,
  },
  emptyIcon: {
    width: 52,
    height: 52,
    borderRadius: radii.pill,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.6)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  emptyTitle: { fontFamily: fonts.bold, fontSize: 15, color: colors.text },
  emptyBody: {
    fontFamily: fonts.regular,
    fontSize: 13,
    color: colors.textMuted,
    textAlign: 'center',
    lineHeight: 19,
    maxWidth: 320,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
  },
  rowText: { flex: 1, gap: 2 },
  rowTitle: { fontFamily: fonts.bold, fontSize: 14, color: colors.text },
  rowDetail: { fontFamily: fonts.regular, fontSize: 12, color: colors.textMuted, lineHeight: 17 },
  separator: { height: 1, backgroundColor: colors.hairline, marginLeft: spacing.lg },
});
