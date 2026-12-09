/**
 * Dashboard. Reads GET /stats/summary for the headline numbers (all derived
 * server-side) and a due-soonest slice of the ledger for the "needs attention"
 * list. The client never recomputes money totals.
 */

import React from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { Card } from '@/components/Button';
import { CollectionChart, fittedMoneySize, ProgressBar, StatTile } from '@/components/Stats';
import { InlineError } from '@/components/Feedback';
import { HeroSheen } from '@/components/Glass';
import { GlassPressable } from '@/components/GlassPressable';
import { Section } from '@/components/Section';
import { DebtRow } from '@/components/Rows';
import { Screen, ScreenHeader } from '@/components/Screen';
import { HomeSkeleton, SectionSkeleton } from '@/components/Skeleton';
import { Text } from '@/components/Text';
import {
  ArrowRight,
  Check,
  CircleAlert,
  HandCoins,
  Plus,
  ReceiptText,
  UserPlus,
} from '@/components/icons';
import { useDebts, useStats } from '@/api/queries';
import { useAuth } from '@/auth/AuthContext';
import { tapHaptic } from '@/lib/haptics';
import { formatDateOnly, formatMoney, shortDayLabel, todayDateOnly } from '@/lib/format';
import { colors, fonts, gradients, layout, radii, shadows, spacing } from '@/theme';

type IconComponent = React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;

export default function HomeScreen(): React.JSX.Element {
  const router = useRouter();
  const { currency, user } = useAuth();
  const stats = useStats();
  const ledger = useDebts({ sort: 'due_soon' });

  const summary = stats.data;
  const ratio = (summary?.collectedPercent ?? 0) / 100;

  const open = (ledger.data ?? []).filter((debt) => debt.status !== 'settled');
  const today = todayDateOnly();
  const overdue = open.filter((debt) => debt.isOverdue).slice(0, 2);
  const dueSoon = open.filter((debt) => debt.dueDate !== null && debt.dueDate >= today).slice(0, 2);
  const attention = [...overdue, ...dueSoon.filter((debt) => !overdue.some((item) => item.id === debt.id))].slice(
    0,
    3,
  );

  const chartPoints = (summary?.recentCollections ?? []).map((point) => ({
    label: shortDayLabel(point.day),
    value: point.total,
  }));

  const firstName = (user?.name ?? '').trim().split(/\s+/)[0] ?? '';
  const openCount = summary ? summary.pendingCount + summary.partialCount : 0;
  const overdueCount = summary?.overdueCount ?? 0;
  const { width: viewportWidth } = useWindowDimensions();
  const narrow = viewportWidth < 360;
  const owed = formatMoney(summary?.totalOutstanding ?? '0.00', currency);
  const heroContentWidth =
    Math.min(viewportWidth, layout.maxContentWidth) - layout.screenPadding * 2 - spacing.xl * 2;
  const heroAmountSize = fittedMoneySize(owed, heroContentWidth, 36);

  const refresh = (): void => {
    void Promise.all([stats.refetch(), ledger.refetch()]);
  };

  return (
    <Screen
      hasTabBar
      loading={stats.isLoading && !summary}
      skeleton={<HomeSkeleton />}
      error={summary ? undefined : stats.error}
      onRetry={() => void stats.refetch()}
      refreshing={stats.isRefetching || ledger.isRefetching}
      onRefresh={refresh}
      header={
        <ScreenHeader
          eyebrow={formatDateOnly(today)}
          title={firstName ? `Hi, ${firstName}` : 'Overview'}
          subtitle="Here is where your ledger stands today."
        />
      }
    >
      {stats.error && summary ? (
        <InlineError
          title="Could not refresh your totals"
          error={stats.error}
          onRetry={() => void stats.refetch()}
        />
      ) : null}

      <View style={styles.heroShadow}>
        <LinearGradient
          colors={gradients.hero}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.hero}
        >
          <HeroSheen />
          <View style={styles.heroOrbLarge} />
          <View style={styles.heroOrbSmall} />

          <View style={styles.heroTopRow}>
            <View style={styles.heroEyebrowRow}>
              <View style={styles.heroEyebrowIcon}>
                <HandCoins size={14} color={colors.auroraMint} strokeWidth={2} />
              </View>
              <Text style={styles.heroEyebrow}>You are owed</Text>
            </View>
            <View style={styles.heroPercentPill}>
              <Text style={styles.heroPercent}>{Math.round(ratio * 100)}% collected</Text>
            </View>
          </View>

          <Text
            style={[
              styles.heroAmount,
              { fontSize: heroAmountSize, lineHeight: heroAmountSize + 6 },
            ]}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.7}
          >
            {owed}
          </Text>

          <View style={styles.progressBlock}>
            <View style={[styles.progressLabels, narrow ? styles.progressLabelsNarrow : null]}>
              <Text style={styles.heroProgressMeta}>
                {formatMoney(summary?.totalCollected ?? '0.00', currency)} back
              </Text>
              <Text style={styles.heroProgressMeta}>
                of {formatMoney(summary?.totalLent ?? '0.00', currency)} lent
              </Text>
            </View>
            <ProgressBar ratio={ratio} tone="light" />
          </View>

          <View style={styles.heroStats}>
            <HeroStat label="Open" value={String(openCount)} />
            <View style={styles.heroDivider} />
            <HeroStat label="Overdue" value={String(overdueCount)} danger={overdueCount > 0} />
            <View style={styles.heroDivider} />
            <HeroStat label="Settled" value={String(summary?.settledCount ?? 0)} />
          </View>
        </LinearGradient>
      </View>

      <View style={styles.quickActions}>
        <QuickAction
          icon={Plus}
          label="Add debt"
          detail="New loan"
          tone="primary"
          compact={narrow}
          onPress={() => router.push('/debt/new')}
        />
        <QuickAction
          icon={UserPlus}
          label="Add person"
          detail="New contact"
          compact={narrow}
          onPress={() => router.push('/person/new')}
        />
        <QuickAction
          icon={ReceiptText}
          label="All debts"
          detail="Open ledger"
          compact={narrow}
          onPress={() => router.push('/(tabs)/debts')}
        />
      </View>

      <Section
        title="Needs attention"
        action={
          ledger.data && open.length > 0 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="See all debts"
              onPress={() => {
                tapHaptic();
                router.push('/(tabs)/debts');
              }}
              style={({ pressed }) => [styles.seeAll, pressed ? styles.pressed : null]}
            >
              <Text style={styles.seeAllText}>See all</Text>
              <ArrowRight size={13} color={colors.primary} strokeWidth={2.2} />
            </Pressable>
          ) : null
        }
      >
        {ledger.error ? (
          <InlineError
            title="Could not load your ledger"
            error={ledger.error}
            onRetry={() => void ledger.refetch()}
          />
        ) : !ledger.data ? (
          <SectionSkeleton rows={3} />
        ) : attention.length === 0 ? (
          <Card padded={false} blur={false} tone="clear">
            <View style={styles.quietCard}>
              <View style={styles.quietIcon}>
                <Check size={19} color={colors.success} strokeWidth={2.3} />
              </View>
              <View style={styles.quietText}>
                <Text style={styles.quietTitle}>
                  {open.length === 0 ? 'Nothing open right now' : 'Nothing urgent'}
                </Text>
                <Text style={styles.quietBody}>
                  {open.length === 0
                    ? 'When you lend again, the new debt will appear here.'
                    : 'No overdue or upcoming due dates. Nice and quiet.'}
                </Text>
              </View>
              {open.length === 0 ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    tapHaptic();
                    router.push('/debt/new');
                  }}
                  style={({ pressed }) => [styles.quietAction, pressed ? styles.pressed : null]}
                >
                  <Plus size={14} color={colors.primary} strokeWidth={2.4} />
                  <Text style={styles.quietActionText}>Start</Text>
                </Pressable>
              ) : null}
            </View>
          </Card>
        ) : (
          attention.map((debt) => (
            <DebtRow key={debt.id} debt={debt} onPress={() => router.push(`/debt/${debt.id}`)} />
          ))
        )}
      </Section>

      <Section
        title="Collections"
        action={
          <View style={styles.sectionMeta}>
            <Text style={styles.sectionMetaText}>Last 14 days</Text>
            <ArrowRight size={14} color={colors.textFaint} strokeWidth={2} />
          </View>
        }
      >
        <Card style={styles.chartCard}>
          <View style={styles.chartHeader}>
            <View style={styles.chartHeaderText}>
              <Text style={styles.chartLabel}>Payments received</Text>
              <Text style={styles.chartValue}>{formatMoney(summary?.totalCollected ?? '0.00', currency)}</Text>
            </View>
            <View style={styles.chartBadge}>
              <Text style={styles.chartBadgeText}>{summary?.settledCount ?? 0} settled</Text>
            </View>
          </View>
          <CollectionChart points={chartPoints} />
        </Card>
      </Section>

      <View style={styles.tileRow}>
        <StatTile
          label="Total lent"
          value={formatMoney(summary?.totalLent ?? '0.00', currency)}
          hint={`${summary?.debtCount ?? 0} ${summary?.debtCount === 1 ? 'debt' : 'debts'} recorded`}
        />
        <StatTile
          label="Overdue"
          value={formatMoney(summary?.overdueAmount ?? '0.00', currency)}
          hint={overdueCount > 0 ? `${overdueCount} past due` : 'Nothing overdue'}
          tone={overdueCount > 0 ? 'danger' : 'success'}
          icon={
            overdueCount > 0 ? (
              <CircleAlert size={15} color={colors.danger} strokeWidth={2} />
            ) : (
              <Check size={15} color={colors.success} strokeWidth={2.3} />
            )
          }
        />
      </View>
    </Screen>
  );
}

function HeroStat({
  label,
  value,
  danger = false,
}: {
  label: string;
  value: string;
  danger?: boolean;
}): React.JSX.Element {
  return (
    <View style={styles.heroStat}>
      <Text style={[styles.heroStatValue, danger ? styles.heroStatDanger : null]}>{value}</Text>
      <Text style={styles.heroStatLabel}>{label}</Text>
    </View>
  );
}

function QuickAction({
  icon: Icon,
  label,
  detail,
  tone = 'surface',
  compact = false,
  onPress,
}: {
  icon: IconComponent;
  label: string;
  detail: string;
  tone?: 'primary' | 'surface';
  compact?: boolean;
  onPress: () => void;
}): React.JSX.Element {
  const primary = tone === 'primary';

  return (
    <GlassPressable
      accessibilityLabel={label}
      onPress={() => {
        tapHaptic();
        onPress();
      }}
      radius={radii.lg}
      shadow={primary ? 'glow' : 'soft'}
      style={styles.quickActionHost}
      contentStyle={[
        styles.quickAction,
        compact ? styles.quickActionCompact : null,
        primary ? styles.quickActionPrimary : null,
      ]}
      pressedStyle={styles.quickActionPressed}
    >
      {primary ? (
        <>
          <LinearGradient
            pointerEvents="none"
            colors={gradients.lagoon}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
          <LinearGradient
            pointerEvents="none"
            colors={['rgba(255, 255, 255, 0.28)', 'rgba(255, 255, 255, 0)']}
            start={{ x: 0, y: 0 }}
            end={{ x: 0.5, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
        </>
      ) : null}
      <View style={[styles.quickIcon, primary ? styles.quickIconPrimary : null]}>
        <Icon
          size={19}
          color={primary ? colors.primaryText : colors.primary}
          strokeWidth={2}
        />
      </View>
      <Text
        style={[
          styles.quickLabel,
          compact ? styles.quickLabelCompact : null,
          primary ? styles.quickLabelPrimary : null,
        ]}
      >
        {label}
      </Text>
      <Text style={[styles.quickDetail, primary ? styles.quickDetailPrimary : null]}>{detail}</Text>
    </GlassPressable>
  );
}

const styles = StyleSheet.create({
  heroShadow: {
    borderRadius: radii.xl,
    ...shadows.floating,
  },
  hero: {
    borderRadius: radii.xl,
    padding: spacing.xl,
    gap: spacing.md,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.24)',
  },
  heroOrbLarge: {
    position: 'absolute',
    width: 260,
    height: 260,
    borderRadius: 130,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    top: -128,
    right: -82,
  },
  heroOrbSmall: {
    position: 'absolute',
    width: 168,
    height: 168,
    borderRadius: 84,
    backgroundColor: 'rgba(111, 227, 193, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(111, 227, 193, 0.18)',
    bottom: -100,
    left: -46,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  heroEyebrowRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexShrink: 1 },
  heroEyebrowIcon: {
    width: 28,
    height: 28,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroEyebrow: {
    fontFamily: fonts.bold,
    fontSize: 10.5,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    color: 'rgba(255, 255, 255, 0.76)',
  },
  heroPercentPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
  },
  heroPercent: { fontFamily: fonts.semibold, fontSize: 10.5, color: 'rgba(255, 255, 255, 0.84)' },
  heroAmount: {
    fontFamily: fonts.displayBold,
    fontSize: 36,
    lineHeight: 42,
    letterSpacing: -1,
    color: colors.primaryText,
    fontVariant: ['tabular-nums'],
  },
  progressBlock: { gap: spacing.sm, marginTop: spacing.xs },
  progressLabels: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  progressLabelsNarrow: { flexDirection: 'column', alignItems: 'flex-start', gap: 2 },
  heroProgressMeta: {
    fontFamily: fonts.medium,
    fontSize: 11.5,
    color: 'rgba(255, 255, 255, 0.72)',
    fontVariant: ['tabular-nums'],
  },
  heroStats: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: spacing.sm,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.14)',
  },
  heroStat: { flex: 1, gap: 1 },
  heroStatValue: {
    fontFamily: fonts.displayBold,
    fontSize: 19,
    color: colors.primaryText,
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.3,
  },
  heroStatDanger: { color: '#FFD3CC' },
  heroStatLabel: {
    fontFamily: fonts.regular,
    fontSize: 11,
    color: 'rgba(255, 255, 255, 0.62)',
  },
  heroDivider: {
    width: 1,
    height: 28,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    marginHorizontal: spacing.md,
  },
  quickActions: { flexDirection: 'row', alignItems: 'stretch', gap: spacing.sm },
  quickActionHost: { flex: 1, borderRadius: radii.lg },
  quickAction: {
    flex: 1,
    paddingVertical: spacing.md + 2,
    paddingHorizontal: 10,
    borderRadius: radii.lg,
    borderColor: 'rgba(255, 255, 255, 0.82)',
    backgroundColor: 'rgba(255, 255, 255, 0.56)',
    gap: 4,
  },
  quickActionCompact: { paddingHorizontal: spacing.sm },
  quickActionPrimary: {
    backgroundColor: colors.primary,
    borderColor: 'rgba(255, 255, 255, 0.34)',
  },
  quickActionPressed: { opacity: 0.9, transform: [{ scale: 0.98 }] },
  quickIcon: {
    width: 36,
    height: 36,
    borderRadius: radii.pill,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.6)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  quickIconPrimary: {
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  quickLabel: {
    fontFamily: fonts.bold,
    fontSize: 12.5,
    color: colors.text,
    letterSpacing: -0.1,
  },
  quickLabelCompact: { fontSize: 12 },
  quickLabelPrimary: { color: colors.primaryText },
  quickDetail: { fontFamily: fonts.regular, fontSize: 10.5, color: colors.textMuted },
  quickDetailPrimary: { color: 'rgba(255, 255, 255, 0.68)' },
  seeAll: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.56)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.8)',
  },
  seeAllText: { fontFamily: fonts.bold, fontSize: 11.5, color: colors.primary },
  pressed: { opacity: 0.65 },
  quietCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
  },
  quietIcon: {
    width: 42,
    height: 42,
    borderRadius: radii.pill,
    backgroundColor: colors.successSoft,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.6)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  quietText: { flex: 1, gap: 2 },
  quietTitle: { fontFamily: fonts.bold, fontSize: 14, color: colors.text },
  quietBody: { fontFamily: fonts.regular, fontSize: 12.5, color: colors.textMuted, lineHeight: 18 },
  quietAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 7,
    borderRadius: radii.pill,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.55)',
  },
  quietActionText: { fontFamily: fonts.bold, fontSize: 11.5, color: colors.primary },
  sectionMeta: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  sectionMetaText: { fontFamily: fonts.regular, fontSize: 11.5, color: colors.textMuted },
  chartCard: { gap: spacing.sm },
  chartHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  chartHeaderText: { flex: 1, gap: 2 },
  chartLabel: { fontFamily: fonts.medium, fontSize: 12, color: colors.textMuted },
  chartValue: {
    fontFamily: fonts.displayBold,
    fontSize: 24,
    lineHeight: 30,
    color: colors.text,
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.5,
  },
  chartBadge: {
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 5,
    borderRadius: radii.pill,
    backgroundColor: colors.successSoft,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.55)',
  },
  chartBadgeText: { fontFamily: fonts.bold, fontSize: 10.5, color: colors.success },
  tileRow: { flexDirection: 'row', gap: spacing.md, flexWrap: 'wrap' },
});
