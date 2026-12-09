/**
 * The debts ledger. Filtering happens server-side (status, sort, search,
 * overdue) so the list never disagrees with the stats; the client only owns the
 * filter controls and debounces the search box.
 */

import React from 'react';
import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { Card } from '@/components/Button';
import { Segmented, TogglePill } from '@/components/Choice';
import { FloatingActionButton } from '@/components/Fab';
import { InlineError } from '@/components/Feedback';
import { GlassPressable } from '@/components/GlassPressable';
import { InlineEmptyState, Screen, ScreenHeader } from '@/components/Screen';
import { SearchField } from '@/components/SearchField';
import { DebtRow } from '@/components/Rows';
import { ListSkeleton } from '@/components/Skeleton';
import { Text } from '@/components/Text';
import { SlidersHorizontal, X } from '@/components/icons';
import { useDebts } from '@/api/queries';
import { useAuth } from '@/auth/AuthContext';
import { tapHaptic } from '@/lib/haptics';
import { formatMoney, parseMoney } from '@/lib/format';
import { DEBT_SORTS } from '@/api/types';
import type { DebtFilters, DebtSort } from '@/api/types';
import { colors, fonts, gradients, radii, spacing } from '@/theme';

type StatusOption = 'all' | 'pending' | 'partial' | 'settled';

const STATUS_OPTIONS: { value: StatusOption; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'pending', label: 'Pending' },
  { value: 'partial', label: 'Partial' },
  { value: 'settled', label: 'Settled' },
];

const SHORT_SORT: Record<DebtSort, string> = {
  recent: 'Recent',
  oldest: 'Oldest',
  amount_high: 'High',
  amount_low: 'Low',
  due_soon: 'Due soon',
};

export default function DebtsScreen(): React.JSX.Element {
  const router = useRouter();
  const { currency } = useAuth();

  const [searchText, setSearchText] = React.useState('');
  const [debounced, setDebounced] = React.useState('');
  const [status, setStatus] = React.useState<StatusOption>('all');
  const [sort, setSort] = React.useState<DebtSort>('recent');
  const [overdueOnly, setOverdueOnly] = React.useState(false);
  const [filtersOpen, setFiltersOpen] = React.useState(false);

  React.useEffect(() => {
    const handle = setTimeout(() => setDebounced(searchText.trim()), 300);
    return () => clearTimeout(handle);
  }, [searchText]);

  const filters: DebtFilters = {
    status,
    sort,
    ...(debounced !== '' ? { q: debounced } : {}),
    ...(overdueOnly ? { overdue: true } : {}),
  };

  const { data, isLoading, error, refetch, isRefetching } = useDebts(filters);
  const debts = data ?? [];
  const outstanding = debts
    .filter((debt) => debt.status !== 'settled')
    .reduce((sum, debt) => sum + parseMoney(debt.balance), 0);

  const hasFilters = status !== 'all' || overdueOnly || debounced !== '';
  const isFiltered = hasFilters || sort !== 'recent' || searchText.trim() !== '';
  const filterCount =
    (status !== 'all' ? 1 : 0) + (overdueOnly ? 1 : 0) + (sort !== 'recent' ? 1 : 0);

  const clearFilters = (): void => {
    setStatus('all');
    setOverdueOnly(false);
    setSort('recent');
    setSearchText('');
    setDebounced('');
    setFiltersOpen(false);
  };

  const activeChips: { key: string; label: string; onClear: () => void }[] = [];
  if (status !== 'all') {
    activeChips.push({ key: 'status', label: STATUS_OPTIONS.find((item) => item.value === status)?.label ?? status, onClear: () => setStatus('all') });
  }
  if (overdueOnly) {
    activeChips.push({ key: 'overdue', label: 'Overdue only', onClear: () => setOverdueOnly(false) });
  }
  if (sort !== 'recent') {
    activeChips.push({ key: 'sort', label: `Sort: ${SHORT_SORT[sort]}`, onClear: () => setSort('recent') });
  }

  return (
    <Screen
      hasTabBar
      loading={isLoading && debts.length === 0}
      skeleton={<ListSkeleton rows={5} search filters />}
      error={debts.length > 0 ? undefined : error}
      onRetry={() => void refetch()}
      refreshing={isRefetching}
      onRefresh={() => void refetch()}
      isEmpty={debts.length === 0 && !isFiltered}
      emptyTitle="No debts yet"
      emptyMessage="Record the first loan you made and it will show up here."
      emptyAction={{ label: 'Record a debt', onPress: () => router.push('/debt/new') }}
      fab={
        debts.length > 0 || isFiltered ? (
          <FloatingActionButton label="New debt" onPress={() => router.push('/debt/new')} />
        ) : null
      }
      header={
        <ScreenHeader
          eyebrow="Ledger"
          title="Debts"
          subtitle={
            debts.length === 0
              ? 'Your complete lending ledger.'
              : `${debts.length} shown · ${formatMoney(outstanding.toFixed(2), currency)} open`
          }
        />
      }
    >
      <View style={styles.searchRow}>
        <SearchField
          value={searchText}
          onChangeText={setSearchText}
          placeholder="Search name or note"
          accessibilityLabel="Search debts"
          style={styles.searchField}
        />

        <GlassPressable
          accessibilityLabel="Open filters"
          accessibilityState={{ expanded: filtersOpen }}
          onPress={() => {
            tapHaptic();
            setFiltersOpen((value) => !value);
          }}
          radius={radii.pill}
          shadow={filtersOpen ? 'glow' : 'soft'}
          style={styles.filterButtonHost}
          contentStyle={[styles.filterButton, filtersOpen ? styles.filterButtonActive : null]}
          pressedStyle={styles.filterButtonPressed}
        >
          {filtersOpen ? (
            <LinearGradient
              pointerEvents="none"
              colors={gradients.lagoon}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
          ) : null}
          <View style={styles.filterIcon}>
            <SlidersHorizontal
              size={18}
              color={filtersOpen ? colors.primaryText : colors.primary}
              strokeWidth={1.9}
            />
          </View>
          {filterCount > 0 && !filtersOpen ? <View style={styles.filterDot} /> : null}
        </GlassPressable>
      </View>

      {filtersOpen ? (
        <Card style={styles.filterPanel}>
          <View style={styles.filterSection}>
            <Text style={styles.filterLabel}>Status</Text>
            <Segmented options={STATUS_OPTIONS} value={status} onChange={setStatus} />
          </View>
          <View style={styles.filterSection}>
            <Text style={styles.filterLabel}>Sort by</Text>
            <Segmented
              options={DEBT_SORTS.map((item) => ({ value: item.value, label: SHORT_SORT[item.value] }))}
              value={sort}
              onChange={setSort}
            />
          </View>
          <View style={styles.filterFooter}>
            <TogglePill label="Only overdue" value={overdueOnly} onChange={setOverdueOnly} />
            {hasFilters || sort !== 'recent' ? (
              <Text accessibilityRole="button" onPress={clearFilters} style={styles.clearAll}>
                Clear all
              </Text>
            ) : null}
          </View>
        </Card>
      ) : null}

      {activeChips.length > 0 ? (
        <View style={styles.activeRow}>
          {activeChips.map((chip) => (
            <GlassPressable
              key={chip.key}
              accessibilityLabel={`Remove ${chip.label} filter`}
              onPress={() => {
                tapHaptic();
                chip.onClear();
              }}
              radius={radii.pill}
              contentStyle={styles.activeChip}
              pressedStyle={styles.activeChipPressed}
            >
              <Text style={styles.activeChipText}>{chip.label}</Text>
              <X size={12} color={colors.primary} strokeWidth={2.2} />
            </GlassPressable>
          ))}
        </View>
      ) : null}

      <View style={styles.list}>
        {error && debts.length > 0 ? (
          <InlineError
            title="Could not refresh the ledger"
            error={error}
            onRetry={() => void refetch()}
          />
        ) : null}
        {debts.length === 0 ? (
          <InlineEmptyState
            title="Nothing matches"
            message="Try another search, or clear the filters to see the whole ledger."
            actionLabel="Clear filters"
            onAction={clearFilters}
          />
        ) : (
          debts.map((debt) => (
            <DebtRow key={debt.id} debt={debt} onPress={() => router.push(`/debt/${debt.id}`)} />
          ))
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  searchField: { flex: 1 },
  filterButtonHost: { width: 52, height: 52, borderRadius: radii.pill },
  filterButton: {
    flex: 1,
    borderRadius: radii.pill,
    borderColor: 'rgba(255, 255, 255, 0.85)',
    backgroundColor: 'rgba(255, 255, 255, 0.58)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterButtonActive: { borderColor: 'rgba(255, 255, 255, 0.4)' },
  filterButtonPressed: { opacity: 0.82, transform: [{ scale: 0.97 }] },
  filterIcon: { alignItems: 'center', justifyContent: 'center' },
  filterDot: {
    position: 'absolute',
    top: 12,
    right: 12,
    width: 7,
    height: 7,
    borderRadius: radii.pill,
    backgroundColor: colors.accent,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.9)',
  },
  filterPanel: { gap: spacing.lg },
  filterSection: { gap: spacing.sm },
  filterLabel: {
    fontFamily: fonts.bold,
    fontSize: 10.5,
    letterSpacing: 1,
    textTransform: 'uppercase',
    color: colors.textMuted,
  },
  filterFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  clearAll: { fontFamily: fonts.bold, fontSize: 12.5, color: colors.danger },
  activeRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', gap: spacing.sm },
  activeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.6)',
    borderColor: 'rgba(255, 255, 255, 0.75)',
  },
  activeChipPressed: { opacity: 0.7 },
  activeChipText: { fontFamily: fonts.bold, fontSize: 11.5, color: colors.primary },
  list: { gap: spacing.sm },
});
