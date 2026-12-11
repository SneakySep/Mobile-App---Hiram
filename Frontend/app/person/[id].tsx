/**
 * Person detail: their aggregate balances (recomputed from their own debt list
 * so the numbers are always consistent with what is shown) plus every debt they
 * have. Lets you add a debt for them, edit their info, or delete them.
 */

import React from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Button, Card } from '@/components/Button';
import { InlineError } from '@/components/Feedback';
import { HeroSheen } from '@/components/Glass';
import { DebtRow } from '@/components/Rows';
import { DetailRow, Section } from '@/components/Section';
import { ActionText, BackButton, Screen, ScreenHeader } from '@/components/Screen';
import { Sheet } from '@/components/Sheet';
import { PersonSkeleton, SectionSkeleton, StatsTilesSkeleton } from '@/components/Skeleton';
import { StatTile } from '@/components/Stats';
import { Text } from '@/components/Text';
import { Ellipsis, Phone, Plus, Trash, TriangleAlert, WalletCards } from '@/components/icons';
import { useDebtor, useDebts, useDeleteDebtor } from '@/api/queries';
import { useAuth } from '@/auth/AuthContext';
import { confirmAction, notify } from '@/lib/dialogs';
import { notFoundError } from '@/lib/errors';
import { errorHaptic, successHaptic, tapHaptic } from '@/lib/haptics';
import { formatMoney, parseMoney } from '@/lib/format';
import { colors, fonts, gradients, radii, shadows, spacing } from '@/theme';

export default function PersonDetailScreen(): React.JSX.Element {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const debtorId = Number.parseInt(String(id ?? ''), 10);
  const validId = Number.isFinite(debtorId);

  const { currency } = useAuth();
  const { data: debtor, isLoading, error, refetch, isRefetching } = useDebtor(validId ? debtorId : null);
  const {
    data: debts = [],
    isLoading: debtsLoading,
    error: debtsError,
    isRefetching: debtsRefetching,
    refetch: refetchDebts,
  } = useDebts(
    { debtorId: validId ? debtorId : -1, sort: 'recent' },
    { enabled: validId },
  );
  const remove = useDeleteDebtor();
  const [actionsOpen, setActionsOpen] = React.useState(false);

  const debtsReady = !debtsLoading && !debtsError;
  const outstanding = debts
    .filter((debt) => debt.status !== 'settled')
    .reduce((sum, debt) => sum + parseMoney(debt.balance), 0);
  const totalLent = debts.reduce((sum, debt) => sum + parseMoney(debt.amount), 0);
  const overdueCount = debts.filter((debt) => debt.isOverdue).length;
  const debtCount = debtsReady ? debts.length : debtor?.debtCount ?? null;

  const refresh = (): void => {
    void refetch();
    if (validId) void refetchDebts();
  };

  const confirmDelete = async (): Promise<void> => {
    if (!debtor) return;
    setActionsOpen(false);

    const confirmed = await confirmAction({
      title: 'Delete this person?',
      message:
        debtCount === null
          ? 'All of their debts will also be removed. You can restore them from Recently deleted.'
          : `Their ${debtCount} debt${debtCount === 1 ? '' : 's'} will also be removed. You can restore them from Recently deleted.`,
      confirmLabel: 'Delete',
      destructive: true,
    });

    if (!confirmed) return;

    try {
      await remove.mutateAsync(debtor.id);
      successHaptic();
      router.dismissTo('/(tabs)/people');
    } catch (err) {
      errorHaptic();
      notify('Could not delete person', err instanceof Error ? err.message : 'Please try again.');
    }
  };

  const openPhone = (): void => {
    if (!debtor?.phone) return;
    tapHaptic();
    void Linking.openURL(`tel:${debtor.phone}`);
  };

  const recordDebt = (): void => {
    router.push({ pathname: '/debt/new', params: { debtorId: String(debtorId) } });
  };

  return (
    <Screen
      backdrop="detail"
      loading={isLoading && !debtor}
      skeleton={<PersonSkeleton />}
      error={!validId ? notFoundError('This person could not be found. They may have been removed.') : debtor ? undefined : error}
      onRetry={() => void refetch()}
      refreshing={isRefetching || debtsRefetching}
      onRefresh={refresh}
      header={
        <ScreenHeader
          eyebrow="Person"
          title={debtor?.name ?? 'Person'}
          subtitle={debtor?.phone ?? null}
          left={<BackButton onPress={() => router.back()} />}
          right={
            debtor ? (
              <ActionText label="Edit" onPress={() => router.push(`/person/edit?id=${debtorId}`)} />
            ) : undefined
          }
        />
      }
      footer={
        debtor ? (
          <View style={styles.footerRow}>
            <Button
              label="Record a debt"
              leftIcon={<Plus size={17} color={colors.primaryText} strokeWidth={2.2} />}
              onPress={recordDebt}
              style={styles.footerBtn}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="More person actions"
              onPress={() => {
                tapHaptic();
                setActionsOpen(true);
              }}
              style={({ pressed }) => [styles.moreButton, pressed ? styles.morePressed : null]}
            >
              <Ellipsis size={20} color={colors.text} strokeWidth={2} />
            </Pressable>
          </View>
        ) : undefined
      }
    >
      {debtor ? (
        <>
          <View style={styles.identityShadow}>
            <LinearGradient
              colors={gradients.hero}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.identityCard}
            >
              <HeroSheen />
              <View style={styles.identityOrb} />
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{initials(debtor.name)}</Text>
              </View>
              <View style={styles.identityText}>
                <Text style={styles.identityName} numberOfLines={1}>
                  {debtor.name}
                </Text>
                <Text style={styles.identityMeta}>
                  {debtsReady
                    ? `${debtCount === 1 ? '1 debt' : `${debtCount ?? 0} debts`}${
                        overdueCount > 0 ? ` · ${overdueCount} overdue` : ' · all in good standing'
                      }`
                    : debtsError
                      ? 'Debt totals unavailable'
                      : 'Checking their debts…'}
                </Text>
              </View>
              {debtor.phone ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Call ${debtor.name}`}
                  onPress={openPhone}
                  style={({ pressed }) => [styles.callButton, pressed ? styles.callPressed : null]}
                >
                  <Phone size={17} color={colors.primaryText} strokeWidth={2} />
                </Pressable>
              ) : null}
            </LinearGradient>
          </View>

          <View>
            {debtsError ? (
              <InlineError
                title="Could not load their debts"
                error={debtsError}
                onRetry={() => void refetchDebts()}
              />
            ) : debtsLoading && debts.length === 0 ? (
              <StatsTilesSkeleton count={2} />
            ) : (
              <View style={styles.tileRow}>
                <StatTile
                  label="Outstanding"
                  value={formatMoney(outstanding.toFixed(2), currency)}
                  hint={outstanding > 0 ? 'Still to collect' : 'All clear'}
                  tone={outstanding > 0 ? 'danger' : 'success'}
                  icon={<WalletCards size={15} color={outstanding > 0 ? colors.danger : colors.success} strokeWidth={2} />}
                />
                <StatTile
                  label="Total lent"
                  value={formatMoney(totalLent.toFixed(2), currency)}
                  hint={`${debts.length} ${debts.length === 1 ? 'debt' : 'debts'} recorded`}
                />
              </View>
            )}
          </View>

          <Section title="Details">
            <Card style={styles.gap} tone="strong">
              <DetailRow label="Phone" value={debtor.phone} tone={debtor.phone ? 'default' : 'muted'} />
              <DetailRow label="Note" value={debtor.note} tone={debtor.note ? 'default' : 'muted'} />
              <DetailRow
                label="Debts"
                value={debtsReady ? String(debtCount ?? 0) : '—'}
                tone={debtsReady ? 'default' : 'muted'}
              />
              {debtsReady && overdueCount > 0 ? (
                <DetailRow label="Overdue" value={String(overdueCount)} tone="danger" />
              ) : null}
            </Card>
          </Section>

          <Section title={debtsReady ? `Debts (${debts.length})` : 'Debts'}>
            {debtsError ? (
              <InlineError
                title="Could not load their debts"
                error={debtsError}
                onRetry={() => void refetchDebts()}
              />
            ) : debtsLoading && debts.length === 0 ? (
              <SectionSkeleton rows={3} avatar={false} />
            ) : debts.length === 0 ? (
              <Card tone="clear" blur={false}>
                <View style={styles.emptyRow}>
                  <View style={styles.emptyIcon}>
                    <Plus size={19} color={colors.primary} strokeWidth={2.2} />
                  </View>
                  <View style={styles.emptyText}>
                    <Text style={styles.emptyTitle}>No debts yet</Text>
                    <Text style={styles.emptyBody}>Record the first loan for {debtor.name.split(' ')[0]}.</Text>
                  </View>
                </View>
              </Card>
            ) : (
              debts.map((debt) => (
                <DebtRow key={debt.id} debt={debt} onPress={() => router.push(`/debt/${debt.id}`)} />
              ))
            )}
          </Section>

          <Sheet
            visible={actionsOpen}
            onClose={() => setActionsOpen(false)}
            title="Person actions"
            subtitle={debtor.name}
          >
            <View style={styles.deleteBlock}>
              <View style={styles.deleteIcon}>
                <TriangleAlert size={20} color={colors.danger} strokeWidth={2} />
              </View>
              <View style={styles.deleteText}>
                <Text style={styles.deleteTitle}>Delete this person</Text>
                <Text style={styles.deleteBody}>
                  {debtCount === null
                    ? 'This also removes all of their debts. You can restore them from Recently deleted.'
                    : `This also removes their ${debtCount} debt${debtCount === 1 ? '' : 's'}. You can restore them from Recently deleted.`}
                </Text>
              </View>
            </View>
            <Button
              label={remove.isPending ? 'Deleting…' : 'Delete person'}
              variant="danger"
              leftIcon={<Trash size={16} color={colors.primaryText} strokeWidth={2.1} />}
              onPress={() => {
                setActionsOpen(false);
                setTimeout(() => void confirmDelete(), 180);
              }}
              loading={remove.isPending}
              fullWidth
            />
          </Sheet>
        </>
      ) : null}
    </Screen>
  );
}

function initials(name: string | null | undefined): string {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return (parts[0] ?? '?').slice(0, 2).toUpperCase();
  return ((parts[0] ?? '')[0] + (parts[parts.length - 1] ?? '')[0]).toUpperCase();
}

const styles = StyleSheet.create({
  gap: { gap: spacing.md },
  footerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  footerBtn: { flex: 1 },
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
  identityShadow: {
    borderRadius: radii.xl,
    ...shadows.floating,
  },
  identityCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radii.xl,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.22)',
    overflow: 'hidden',
  },
  identityOrb: {
    position: 'absolute',
    width: 190,
    height: 190,
    borderRadius: 95,
    borderWidth: 1,
    borderColor: 'rgba(111, 227, 193, 0.2)',
    backgroundColor: 'rgba(111, 227, 193, 0.06)',
    top: -108,
    right: -56,
  },
  avatar: {
    width: 58,
    height: 58,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontFamily: fonts.displayBold, fontSize: 21, color: colors.primaryText },
  identityText: { flex: 1, gap: 3 },
  identityName: {
    fontFamily: fonts.displayBold,
    fontSize: 21,
    lineHeight: 26,
    color: colors.primaryText,
    letterSpacing: -0.4,
  },
  identityMeta: { fontFamily: fonts.regular, fontSize: 12, color: 'rgba(255, 255, 255, 0.7)' },
  callButton: {
    width: 42,
    height: 42,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.26)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  callPressed: { opacity: 0.65, transform: [{ scale: 0.95 }] },
  tileRow: { flexDirection: 'row', gap: spacing.md, flexWrap: 'wrap' },
  emptyRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  emptyIcon: {
    width: 40,
    height: 40,
    borderRadius: radii.pill,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: { flex: 1, gap: 2 },
  emptyTitle: { fontFamily: fonts.semibold, fontSize: 14, color: colors.text },
  emptyBody: { fontFamily: fonts.regular, fontSize: 12.5, color: colors.textMuted, lineHeight: 18 },
  deleteBlock: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.dangerSoft,
    borderWidth: 1,
    borderColor: 'rgba(201, 54, 43, 0.16)',
  },
  deleteIcon: {
    width: 44,
    height: 44,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.5)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.6)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteText: { flex: 1, gap: 3 },
  deleteTitle: { fontFamily: fonts.bold, fontSize: 15, color: colors.danger },
  deleteBody: { fontFamily: fonts.regular, fontSize: 13, color: colors.textMuted, lineHeight: 19 },
});
