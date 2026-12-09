/**
 * People. GET /debtors returns each debtor with aggregate balances already
 * computed by the backend, so the list can show who owes what without N+1
 * queries from the client.
 */

import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { FloatingActionButton } from '@/components/Fab';
import { InlineError } from '@/components/Feedback';
import { InlineEmptyState, Screen, ScreenHeader } from '@/components/Screen';
import { SearchField } from '@/components/SearchField';
import { DebtorRow } from '@/components/Rows';
import { ListSkeleton } from '@/components/Skeleton';
import { useDebtors } from '@/api/queries';
import { spacing } from '@/theme';

export default function PeopleScreen(): React.JSX.Element {
  const router = useRouter();

  const [searchText, setSearchText] = React.useState('');
  const [debounced, setDebounced] = React.useState('');

  React.useEffect(() => {
    const handle = setTimeout(() => setDebounced(searchText.trim()), 300);
    return () => clearTimeout(handle);
  }, [searchText]);

  const { data, isLoading, error, refetch, isRefetching } = useDebtors(debounced);
  const debtors = data ?? [];
  const isSearching = searchText.trim() !== '';

  return (
    <Screen
      hasTabBar
      loading={isLoading && debtors.length === 0}
      skeleton={<ListSkeleton rows={5} search />}
      error={debtors.length > 0 ? undefined : error}
      onRetry={() => void refetch()}
      refreshing={isRefetching}
      onRefresh={() => void refetch()}
      isEmpty={debtors.length === 0 && !isSearching}
      emptyTitle="No people yet"
      emptyMessage="Add the people you lend to so you can attach debts to them."
      emptyAction={{ label: 'Add a person', onPress: () => router.push('/person/new') }}
      fab={
        debtors.length > 0 || isSearching ? (
          <FloatingActionButton label="New person" onPress={() => router.push('/person/new')} />
        ) : null
      }
      header={
        <ScreenHeader
          eyebrow="Circle"
          title="People"
          subtitle={
            debtors.length === 0
              ? 'The people in your lending circle.'
              : `${debtors.length} ${debtors.length === 1 ? 'person' : 'people'} in your ledger`
          }
        />
      }
    >
      <SearchField
        value={searchText}
        onChangeText={setSearchText}
        placeholder="Search by name or phone"
        accessibilityLabel="Search people"
      />

      <View style={styles.list}>
        {error && debtors.length > 0 ? (
          <InlineError
            title="Could not refresh people"
            error={error}
            onRetry={() => void refetch()}
          />
        ) : null}
        {debtors.length === 0 ? (
          <InlineEmptyState
            title="Nobody found"
            message={`No person matches "${debounced || searchText.trim()}".`}
            actionLabel="Clear search"
            onAction={() => setSearchText('')}
          />
        ) : (
          debtors.map((debtor) => (
            <DebtorRow key={debtor.id} debtor={debtor} onPress={() => router.push(`/person/${debtor.id}`)} />
          ))
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
});
