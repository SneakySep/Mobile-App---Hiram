import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Button } from './Button';
import { Sheet } from './Sheet';
import { Text } from './Text';
import { ChevronLeft, ChevronRight } from './icons';
import { tapHaptic } from '@/lib/haptics';
import { addDaysDateOnly, addMonthsDateOnly, dateOnlyFromDate, formatDateOnly, todayDateOnly } from '@/lib/format';
import { colors, fonts, radii, spacing } from '@/theme';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

function parseDate(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

/** Cross-platform month calendar used by the due-date field. */
export function CalendarSheet({
  value,
  onSelect,
  onClose,
}: {
  value: string;
  onSelect: (value: string) => void;
  onClose: () => void;
}): React.JSX.Element {
  const initial = parseDate(value) ?? parseDate(todayDateOnly()) ?? new Date();
  const [viewMonth, setViewMonth] = React.useState(() => new Date(initial.getFullYear(), initial.getMonth(), 1));
  const [selected, setSelected] = React.useState(value);

  const year = viewMonth.getFullYear();
  const month = viewMonth.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const startDay = new Date(year, month, 1).getDay();
  const cells = [
    ...Array.from({ length: startDay }, () => null),
    ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
  ];

  const moveMonth = (offset: number): void => {
    tapHaptic();
    setViewMonth(new Date(year, month + offset, 1));
  };

  const choose = (day: number): void => {
    tapHaptic();
    setSelected(dateOnlyFromDate(new Date(year, month, day)));
  };

  const chooseQuick = (date: string): void => {
    tapHaptic();
    setSelected(date);
    const parsed = parseDate(date);
    if (parsed) setViewMonth(new Date(parsed.getFullYear(), parsed.getMonth(), 1));
  };

  return (
    <Sheet
      visible
      onClose={onClose}
      title="Due date"
      subtitle="Choose when this debt should be paid."
      footer={
        <View style={styles.footer}>
          <Button label="No due date" variant="secondary" onPress={() => onSelect('')} style={styles.footerBtn} />
          <Button
            label={selected ? `Use ${formatDateOnly(selected)}` : 'Choose a date'}
            onPress={() => {
              if (selected) onSelect(selected);
            }}
            disabled={!selected}
            style={styles.footerBtn}
          />
        </View>
      }
    >
      <View style={styles.quickRow}>
        <Pressable
          accessibilityRole="button"
          onPress={() => chooseQuick(todayDateOnly())}
          style={({ pressed }) => [styles.quickChip, pressed ? styles.pressed : null]}
        >
          <Text style={styles.quickText}>Today</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => chooseQuick(addDaysDateOnly(todayDateOnly(), 7))}
          style={({ pressed }) => [styles.quickChip, pressed ? styles.pressed : null]}
        >
          <Text style={styles.quickText}>In 1 week</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => chooseQuick(addMonthsDateOnly(todayDateOnly(), 1))}
          style={({ pressed }) => [styles.quickChip, pressed ? styles.pressed : null]}
        >
          <Text style={styles.quickText}>In 1 month</Text>
        </Pressable>
      </View>

      <View style={styles.calendar}>
        <View style={styles.monthRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Previous month"
            onPress={() => moveMonth(-1)}
            style={({ pressed }) => [styles.monthButton, pressed ? styles.pressed : null]}
          >
            <ChevronLeft size={18} color={colors.text} strokeWidth={2} />
          </Pressable>
          <Text style={styles.monthLabel}>
            {MONTHS[month]} {year}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Next month"
            onPress={() => moveMonth(1)}
            style={({ pressed }) => [styles.monthButton, pressed ? styles.pressed : null]}
          >
            <ChevronRight size={18} color={colors.text} strokeWidth={2} />
          </Pressable>
        </View>

        <View style={styles.weekRow}>
          {WEEKDAYS.map((day, index) => (
            <Text key={`${day}-${index}`} style={styles.weekday}>
              {day}
            </Text>
          ))}
        </View>

        <View style={styles.grid}>
          {cells.map((day, index) => {
            if (day === null) {
              return <View key={`blank-${index}`} style={styles.dayCell} />;
            }
            const date = dateOnlyFromDate(new Date(year, month, day));
            const active = selected === date;
            const today = date === todayDateOnly();
            return (
              <Pressable
                key={date}
                accessibilityRole="button"
                accessibilityLabel={formatDateOnly(date) ?? date}
                accessibilityState={{ selected: active }}
                onPress={() => choose(day)}
                style={styles.dayCell}
              >
                <View style={[styles.dayInner, today ? styles.today : null, active ? styles.selected : null]}>
                  <Text style={[styles.dayText, active ? styles.selectedText : null]}>{day}</Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  quickRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  quickChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: radii.pill,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.6)',
  },
  quickText: { fontFamily: fonts.bold, fontSize: 12, color: colors.primary },
  pressed: { opacity: 0.65 },
  calendar: { gap: spacing.sm },
  monthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  monthButton: {
    width: 38,
    height: 38,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.55)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.72)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthLabel: { fontFamily: fonts.bold, fontSize: 15, color: colors.text, letterSpacing: -0.2 },
  weekRow: { flexDirection: 'row', paddingTop: spacing.sm },
  weekday: {
    width: '14.2857%',
    textAlign: 'center',
    fontFamily: fonts.bold,
    fontSize: 10,
    letterSpacing: 0.6,
    color: colors.textMuted,
    paddingVertical: 6,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  dayCell: { width: '14.2857%', alignItems: 'center', paddingVertical: 3 },
  dayInner: {
    width: 37,
    height: 37,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  today: { borderWidth: 1, borderColor: colors.primary, backgroundColor: 'rgba(255, 255, 255, 0.4)' },
  selected: { backgroundColor: colors.primary, borderColor: colors.primary },
  dayText: { fontFamily: fonts.medium, fontSize: 13.5, color: colors.text },
  selectedText: { color: colors.primaryText, fontFamily: fonts.bold },
  footer: { flexDirection: 'row', gap: spacing.sm },
  footerBtn: { flex: 1 },
});
