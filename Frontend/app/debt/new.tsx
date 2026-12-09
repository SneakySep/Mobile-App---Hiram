/**
 * Record a debt. Attach it to an existing person through a searchable picker,
 * or type a new name - the backend creates the debtor and links it when needed.
 * Amount is validated on the client but the server owns the real rules.
 */

import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ApiError } from '@/api/client';
import { Button, Card } from '@/components/Button';
import { CalendarSheet } from '@/components/CalendarSheet';
import { DateField } from '@/components/DateField';
import { ErrorBanner, InlineError } from '@/components/Feedback';
import { Field } from '@/components/Field';
import { BackButton, Screen, ScreenHeader } from '@/components/Screen';
import { SearchField } from '@/components/SearchField';
import { Section } from '@/components/Section';
import { Sheet } from '@/components/Sheet';
import { SectionSkeleton } from '@/components/Skeleton';
import { Text } from '@/components/Text';
import {
  Check,
  ChevronRight,
  HandCoins,
  Plus,
  UserPlus,
  X,
} from '@/components/icons';
import { useCreateDebt, useDebtors } from '@/api/queries';
import { useAuth } from '@/auth/AuthContext';
import { errorHaptic, successHaptic, tapHaptic } from '@/lib/haptics';
import {
  amount as validateAmount,
  blankToNull,
  dateOnly as validateDate,
  mergeErrors,
  normalizeAmount,
  required,
  type FieldErrors,
} from '@/lib/validation';
import { addDaysDateOnly, addMonthsDateOnly, formatDateOnly, todayDateOnly } from '@/lib/format';
import { colors, fonts, gradients, radii, shadows, spacing } from '@/theme';

export default function NewDebtScreen(): React.JSX.Element {
  const router = useRouter();
  const params = useLocalSearchParams<{ debtorId?: string }>();
  const { currency } = useAuth();
  const createDebt = useCreateDebt();
  const {
    data: people = [],
    isLoading: peopleLoading,
    error: peopleError,
    refetch: refetchPeople,
  } = useDebtors();

  const preselectedId = Number.parseInt(String(params.debtorId ?? ''), 10);
  const [debtorId, setDebtorId] = React.useState<number | null>(
    Number.isFinite(preselectedId) ? preselectedId : null,
  );
  const [debtorName, setDebtorName] = React.useState('');
  const [amount, setAmount] = React.useState('');
  const [dueDate, setDueDate] = React.useState('');
  const [note, setNote] = React.useState('');
  const [errors, setErrors] = React.useState<FieldErrors>({});
  const [pickerOpen, setPickerOpen] = React.useState(false);
  const [calendarOpen, setCalendarOpen] = React.useState(false);
  const [pickerSearch, setPickerSearch] = React.useState('');
  const [savedNotice, setSavedNotice] = React.useState<string | null>(null);

  const selectedPerson = debtorId === null ? null : people.find((person) => person.id === debtorId) ?? null;
  const selectedName = debtorId === null ? '' : debtorName || selectedPerson?.name || 'Selected person';

  const filteredPeople = React.useMemo(() => {
    const query = pickerSearch.trim().toLowerCase();
    if (query === '') return people;
    return people.filter((person) => `${person.name} ${person.phone ?? ''}`.toLowerCase().includes(query));
  }, [people, pickerSearch]);

  const pick = (id: number, name: string): void => {
    setDebtorId(id);
    setDebtorName(name);
    setPickerOpen(false);
    setPickerSearch('');
    setErrors((prev) => ({ ...prev, debtorId: '', debtorName: '' }));
  };

  const useNewName = (): void => {
    setDebtorId(null);
    setDebtorName('');
    setPickerOpen(false);
    setPickerSearch('');
  };

  const openPicker = (): void => {
    tapHaptic();
    setPickerSearch('');
    setPickerOpen(true);
  };

  const onSubmit = async (addAnother = false): Promise<void> => {
    const local: FieldErrors = {};
    const nameIssue = debtorId === null ? required(debtorName, 'Person', 2) : null;
    if (nameIssue) local.debtorName = nameIssue;
    const amountIssue = validateAmount(amount, { required: true, max: 1000000 });
    if (amountIssue) local.amount = amountIssue;
    const dateIssue = validateDate(dueDate);
    if (dateIssue) local.dueDate = dateIssue;

    setErrors(local);
    if (Object.keys(local).length > 0) return;

    try {
      const created = await createDebt.mutateAsync({
        ...(debtorId !== null ? { debtorId } : { debtorName: debtorName.trim() }),
        amount: normalizeAmount(amount),
        dueDate: blankToNull(dueDate),
        note: blankToNull(note),
      });

      successHaptic();

      if (addAnother) {
        setAmount('');
        setDueDate('');
        setNote('');
        setErrors({});
        setSavedNotice(
          `Saved for ${debtorId !== null ? selectedName : debtorName.trim()}. Ready for the next debt.`,
        );
        return;
      }

      router.replace(`/debt/${created.id}`);
    } catch (err) {
      errorHaptic();
      if (err instanceof ApiError) setErrors(mergeErrors(local, err.fields));
    }
  };

  const quickDate = (date: string): void => {
    setDueDate(date);
    setErrors((prev) => ({ ...prev, dueDate: '' }));
  };

  return (
    <Screen
      backdrop="detail"
      header={
        <ScreenHeader
          eyebrow="New entry"
          title="Record a debt"
          subtitle="Who owes you, and how much."
          left={<BackButton onPress={() => router.back()} />}
        />
      }
      footer={
        <View style={styles.footer}>
          <ErrorBanner
            error={createDebt.error}
            title="Could not save this debt"
            onDismiss={() => createDebt.reset()}
          />
          <Button
            label={createDebt.isPending ? 'Saving…' : 'Save debt'}
            onPress={() => void onSubmit(false)}
            loading={createDebt.isPending}
            disabled={createDebt.isPending}
            fullWidth
          />
          <Text
            accessibilityRole="button"
            onPress={() => {
              if (!createDebt.isPending) void onSubmit(true);
            }}
            style={[styles.addAnother, createDebt.isPending ? styles.disabled : null]}
          >
            Save & add another
          </Text>
        </View>
      }
    >
      {savedNotice ? (
        <View style={styles.savedBanner}>
          <Check size={16} color={colors.success} strokeWidth={2.4} />
          <Text style={styles.savedText}>{savedNotice}</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Dismiss saved message"
            onPress={() => setSavedNotice(null)}
            hitSlop={8}
          >
            <X size={14} color={colors.success} strokeWidth={2} />
          </Pressable>
        </View>
      ) : null}

      <Section title="Who owes you?">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={selectedName ? `For ${selectedName}` : 'Choose a person'}
          onPress={openPicker}
          style={({ pressed }) => [styles.personCard, pressed ? styles.personCardPressed : null]}
        >
          <View style={styles.personIcon}>
            {debtorId === null ? (
              <UserPlus size={21} color={colors.primary} strokeWidth={1.9} />
            ) : (
              <Text style={styles.personInitials}>{initials(selectedName)}</Text>
            )}
          </View>
          <View style={styles.personText}>
            <Text style={styles.personLabel}>{debtorId === null ? 'Person' : 'Recording for'}</Text>
            <Text style={[styles.personValue, debtorId === null ? styles.personPlaceholder : null]} numberOfLines={1}>
              {debtorId === null ? 'Choose a person or type a new name' : selectedName}
            </Text>
          </View>
          <ChevronRight size={19} color={colors.textMuted} strokeWidth={1.9} />
        </Pressable>

        {debtorId === null ? (
          <Field
            label="New person's name"
            value={debtorName}
            onChangeText={(text) => {
              setDebtorName(text);
              setErrors((prev) => ({ ...prev, debtorName: '', debtorId: '' }));
            }}
            error={errors.debtorName || errors.debtorId || null}
            hint="No saved person? Type their name and we will add them."
            autoCapitalize="words"
            placeholder="e.g. Juan Dela Cruz"
          />
        ) : null}
      </Section>

      <Card style={styles.formCard} tone="strong">
        <View style={styles.formHeading}>
          <View style={styles.formIcon}>
            <HandCoins size={18} color={colors.primary} strokeWidth={1.9} />
          </View>
          <View style={styles.formHeadingText}>
            <Text style={styles.formTitle}>Loan details</Text>
            <Text style={styles.formSubtitle}>Keep it simple. You can add more later.</Text>
          </View>
        </View>

        <Field
          label="Amount"
          value={amount}
          onChangeText={setAmount}
          error={errors.amount || null}
          keyboardType="decimal-pad"
          adornment={currency}
          placeholder="0.00"
        />

        <DateField
          label="Due date"
          value={dueDate}
          error={errors.dueDate || null}
          hint="Optional · tap to choose a date"
          onPress={() => {
            tapHaptic();
            setCalendarOpen(true);
          }}
          onClear={() => setDueDate('')}
        />

        <View style={styles.quickDates}>
          <Pressable
            accessibilityRole="button"
            onPress={() => quickDate('')}
            style={({ pressed }) => [styles.quickChip, pressed ? styles.pressed : null]}
          >
            {!dueDate ? (
              <LinearGradient
                pointerEvents="none"
                colors={gradients.lagoon}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={StyleSheet.absoluteFill}
              />
            ) : null}
            <Text style={[styles.quickText, !dueDate ? styles.quickTextActive : null]}>No due date</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => quickDate(addDaysDateOnly(todayDateOnly(), 7))}
            style={({ pressed }) => [styles.quickChip, pressed ? styles.pressed : null]}
          >
            <Text style={styles.quickText}>In 1 week</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => quickDate(addMonthsDateOnly(todayDateOnly(), 1))}
            style={({ pressed }) => [styles.quickChip, pressed ? styles.pressed : null]}
          >
            <Text style={styles.quickText}>In 1 month</Text>
          </Pressable>
        </View>
        {dueDate ? <Text style={styles.selectedDate}>Due {formatDateOnly(dueDate)}</Text> : null}

        <Field
          label="Note"
          value={note}
          onChangeText={setNote}
          error={errors.note || null}
          multiline
          placeholder="Optional, e.g. sari-sari store tab"
        />
      </Card>

      <Sheet
        visible={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title="Choose a person"
        subtitle="Pick someone from your ledger, or use a new name."
      >
        <SearchField
          value={pickerSearch}
          onChangeText={setPickerSearch}
          placeholder="Search people"
          accessibilityLabel="Search people"
        />

        <Pressable
          accessibilityRole="button"
          onPress={useNewName}
          style={({ pressed }) => [styles.pickerRow, pressed ? styles.pickerRowPressed : null]}
        >
          <View style={styles.pickerAvatarNew}>
            <Plus size={18} color={colors.primary} strokeWidth={2.2} />
          </View>
          <View style={styles.pickerText}>
            <Text style={styles.pickerName}>Use a new name</Text>
            <Text style={styles.pickerDetail}>Add someone who is not in your ledger yet.</Text>
          </View>
          <ChevronRight size={17} color={colors.textFaint} strokeWidth={2} />
        </Pressable>

        {peopleError ? (
          <InlineError
            title="Could not load your people"
            error={peopleError}
            onRetry={() => void refetchPeople()}
          />
        ) : peopleLoading && people.length === 0 ? (
          <SectionSkeleton rows={3} />
        ) : filteredPeople.length === 0 ? (
          <View style={styles.pickerEmpty}>
            <Text style={styles.pickerEmptyText}>
              {people.length === 0
                ? 'No saved people yet. Use a new name above.'
                : 'No one matches that search.'}
            </Text>
          </View>
        ) : (
          filteredPeople.map((person) => {
            const active = person.id === debtorId;
            return (
              <Pressable
                key={person.id}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => pick(person.id, person.name)}
                style={({ pressed }) => [
                  styles.pickerRow,
                  active ? styles.pickerRowActive : null,
                  pressed ? styles.pickerRowPressed : null,
                ]}
              >
                <View style={styles.pickerAvatar}>
                  <Text style={styles.pickerInitials}>{initials(person.name)}</Text>
                </View>
                <View style={styles.pickerText}>
                  <Text style={styles.pickerName}>{person.name}</Text>
                  <Text style={styles.pickerDetail}>
                    {person.phone || `${person.debtCount ?? 0} ${person.debtCount === 1 ? 'debt' : 'debts'}`}
                  </Text>
                </View>
                {active ? <Check size={18} color={colors.primary} strokeWidth={2.4} /> : null}
              </Pressable>
            );
          })
        )}
      </Sheet>

      {calendarOpen ? (
        <CalendarSheet
          value={dueDate}
          onClose={() => setCalendarOpen(false)}
          onSelect={(value) => {
            quickDate(value);
            setCalendarOpen(false);
          }}
        />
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
  footer: { gap: spacing.xs },
  addAnother: {
    fontFamily: fonts.semibold,
    fontSize: 13,
    color: colors.primary,
    textAlign: 'center',
    paddingVertical: spacing.sm,
  },
  disabled: { opacity: 0.45 },
  savedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.successSoft,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.62)',
  },
  savedText: { flex: 1, fontFamily: fonts.medium, fontSize: 12.5, color: colors.success, lineHeight: 18 },
  personCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.82)',
    backgroundColor: 'rgba(255, 255, 255, 0.58)',
    ...shadows.soft,
  },
  personCardPressed: { opacity: 0.82, transform: [{ scale: 0.995 }] },
  personIcon: {
    width: 48,
    height: 48,
    borderRadius: radii.pill,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.6)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  personInitials: { fontFamily: fonts.displayBold, fontSize: 17, color: colors.primary },
  personText: { flex: 1, gap: 2 },
  personLabel: {
    fontFamily: fonts.bold,
    fontSize: 10.5,
    letterSpacing: 1,
    textTransform: 'uppercase',
    color: colors.textMuted,
  },
  personValue: { fontFamily: fonts.bold, fontSize: 15, color: colors.text },
  personPlaceholder: { fontFamily: fonts.regular, color: colors.textMuted },
  formCard: { gap: spacing.md },
  formHeading: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.xs },
  formIcon: {
    width: 38,
    height: 38,
    borderRadius: radii.pill,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  formHeadingText: { flex: 1, gap: 1 },
  formTitle: { fontFamily: fonts.bold, fontSize: 15, color: colors.text },
  formSubtitle: { fontFamily: fonts.regular, fontSize: 12, color: colors.textMuted },
  quickDates: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: -2 },
  quickChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.52)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.78)',
    overflow: 'hidden',
  },
  quickText: { fontFamily: fonts.medium, fontSize: 11.5, color: colors.textMuted },
  quickTextActive: { fontFamily: fonts.bold, color: colors.primaryText },
  pressed: { opacity: 0.7 },
  selectedDate: { fontFamily: fonts.bold, fontSize: 12, color: colors.primary, marginTop: -4 },
  pickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.xs,
    borderRadius: radii.md,
  },
  pickerRowActive: {
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.55)',
  },
  pickerRowPressed: { opacity: 0.65 },
  pickerAvatar: {
    width: 40,
    height: 40,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.55)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.7)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickerAvatarNew: {
    width: 40,
    height: 40,
    borderRadius: radii.pill,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickerInitials: { fontFamily: fonts.bold, fontSize: 12, color: colors.textMuted },
  pickerText: { flex: 1, gap: 2 },
  pickerName: { fontFamily: fonts.bold, fontSize: 14, color: colors.text },
  pickerDetail: { fontFamily: fonts.regular, fontSize: 12, color: colors.textMuted },
  pickerEmpty: { paddingVertical: spacing.xl, alignItems: 'center' },
  pickerEmptyText: { fontFamily: fonts.regular, fontSize: 13, color: colors.textMuted, textAlign: 'center' },
});
