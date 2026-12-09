import React from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import { radii, spacing } from '@/theme';

/**
 * Quiet skeleton blocks used while a screen loads. The pulse is deliberately
 * slow and low-contrast; it should feel like the page is settling, not blinking.
 */
export function SkeletonBlock({
  width = '100%',
  height = 14,
  radius = radii.sm,
  style,
}: {
  width?: number | `${number}%`;
  height?: number;
  radius?: number;
  style?: StyleProp<ViewStyle>;
}): React.JSX.Element {
  const [pulse] = React.useState(() => new Animated.Value(0.4));

  React.useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 900,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0.4,
          duration: 900,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  return (
    <Animated.View
      style={[
        styles.block,
        { width, height, borderRadius: radius, opacity: pulse },
        style,
      ]}
    />
  );
}

/** Shared wrapper: hides decorative placeholders from assistive technology. */
function SkeletonFrame({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}): React.JSX.Element {
  return (
    <View
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      testID="screen-skeleton"
      style={[styles.skeleton, style]}
    >
      {children}
    </View>
  );
}

function SkeletonRow({
  avatar = true,
  right = true,
}: {
  avatar?: boolean;
  right?: boolean;
}): React.JSX.Element {
  return (
    <View style={styles.row}>
      {avatar ? <SkeletonBlock width={44} height={44} radius={radii.pill} /> : null}
      <View style={styles.rowText}>
        <SkeletonBlock width="58%" height={13} />
        <SkeletonBlock width="38%" height={10} />
      </View>
      {right ? <SkeletonBlock width={64} height={14} /> : null}
    </View>
  );
}

/** Fallback shape for screens that do not pass a custom skeleton. */
export function ScreenSkeleton(): React.JSX.Element {
  return (
    <SkeletonFrame>
      <View style={styles.hero}>
        <SkeletonBlock width="36%" height={10} />
        <SkeletonBlock width="70%" height={38} radius={radii.md} />
        <SkeletonBlock width="100%" height={8} />
        <SkeletonBlock width="52%" height={10} />
      </View>

      <View style={styles.section}>
        {[0, 1, 2].map((index) => (
          <SkeletonRow key={index} />
        ))}
      </View>
    </SkeletonFrame>
  );
}

/** Dashboard: hero balance, quick actions, attention rows, chart, tiles. */
export function HomeSkeleton(): React.JSX.Element {
  return (
    <SkeletonFrame>
      <View style={styles.hero}>
        <View style={styles.heroTop}>
          <SkeletonBlock width={104} height={11} />
          <SkeletonBlock width={86} height={24} radius={radii.pill} />
        </View>
        <SkeletonBlock width="72%" height={40} radius={radii.md} />
        <SkeletonBlock width="100%" height={8} />
        <View style={styles.heroStats}>
          {[0, 1, 2].map((index) => (
            <View key={index} style={styles.heroStat}>
              <SkeletonBlock width="58%" height={20} />
              <SkeletonBlock width="42%" height={9} />
            </View>
          ))}
        </View>
      </View>

      <View style={styles.quickRow}>
        {[0, 1, 2].map((index) => (
          <View key={index} style={styles.quickCard}>
            <SkeletonBlock width={34} height={34} radius={radii.pill} />
            <SkeletonBlock width="70%" height={11} />
            <SkeletonBlock width="50%" height={9} />
          </View>
        ))}
      </View>

      <View style={styles.section}>
        <SkeletonBlock width={104} height={10} />
        <SkeletonRow />
        <SkeletonRow />
      </View>

      <View style={styles.section}>
        <SkeletonBlock width={110} height={10} />
        <View style={styles.chartCard}>
          <SkeletonBlock width="42%" height={11} />
          <SkeletonBlock width="55%" height={26} />
          <View style={styles.chart}>
            {[36, 62, 28, 82, 48, 70, 42].map((height, index) => (
              <View key={index} style={styles.chartColumn}>
                <SkeletonBlock height={height} radius={7} />
              </View>
            ))}
          </View>
        </View>
      </View>

      <StatsTilesSkeleton count={2} />
    </SkeletonFrame>
  );
}

/** Debts and People lists: search (and optional filter) above avatar rows. */
export function ListSkeleton({
  rows = 4,
  search = false,
  filters = false,
}: {
  rows?: number;
  search?: boolean;
  filters?: boolean;
}): React.JSX.Element {
  return (
    <SkeletonFrame>
      {search ? (
        <View style={styles.toolbar}>
          <View style={styles.toolbarField}>
            <SkeletonBlock height={52} radius={radii.pill} />
          </View>
          {filters ? <SkeletonBlock width={52} height={52} radius={radii.pill} /> : null}
        </View>
      ) : null}

      <View style={styles.section}>
        {Array.from({ length: rows }).map((_, index) => (
          <SkeletonRow key={index} />
        ))}
      </View>
    </SkeletonFrame>
  );
}

/** A 2-column stat grid, used by Home, Profile, and person aggregates. */
export function StatsTilesSkeleton({ count = 4 }: { count?: number }): React.JSX.Element {
  return (
    <View testID="stats-skeleton" style={styles.tileRow}>
      {Array.from({ length: count }).map((_, index) => (
        <View key={index} style={styles.tile}>
          <View style={styles.tileTop}>
            <SkeletonBlock width={58} height={9} />
            <SkeletonBlock width={26} height={26} radius={radii.pill} />
          </View>
          <SkeletonBlock width="72%" height={22} />
          <SkeletonBlock width="48%" height={9} />
        </View>
      ))}
    </View>
  );
}

/** Secondary blocks: the people picker and a person's debt list. */
export function SectionSkeleton({
  rows = 3,
  avatar = true,
}: {
  rows?: number;
  avatar?: boolean;
}): React.JSX.Element {
  return (
    <SkeletonFrame style={styles.plainSection}>
      {Array.from({ length: rows }).map((_, index) => (
        <SkeletonRow key={index} avatar={avatar} />
      ))}
    </SkeletonFrame>
  );
}

/** Debt detail: balance hero, details card, payment rows. */
export function DetailSkeleton(): React.JSX.Element {
  return (
    <SkeletonFrame>
      <View style={styles.hero}>
        <View style={styles.heroTop}>
          <SkeletonBlock width={74} height={10} />
          <SkeletonBlock width={92} height={24} radius={radii.pill} />
        </View>
        <SkeletonBlock width="68%" height={40} radius={radii.md} />
        <SkeletonBlock width="48%" height={11} />
        <SkeletonBlock width="100%" height={8} />
        <SkeletonBlock width="36%" height={10} />
      </View>

      <View style={styles.section}>
        <SkeletonBlock width={64} height={10} />
        <View style={styles.detailCard}>
          {[0, 1, 2, 3, 4].map((index) => (
            <View key={index} style={styles.detailLine}>
              <SkeletonBlock width={72} height={10} />
              <SkeletonBlock width={96} height={11} />
            </View>
          ))}
        </View>
      </View>

      <View style={styles.section}>
        <SkeletonBlock width={104} height={10} />
        <SkeletonRow avatar={false} right={false} />
        <SkeletonRow avatar={false} right={false} />
      </View>
    </SkeletonFrame>
  );
}

/** Person detail: identity card, aggregates, details, and their debts. */
export function PersonSkeleton(): React.JSX.Element {
  return (
    <SkeletonFrame>
      <View style={styles.identityCard}>
        <SkeletonBlock width={58} height={58} radius={radii.pill} />
        <View style={styles.identityText}>
          <SkeletonBlock width="58%" height={19} />
          <SkeletonBlock width="42%" height={10} />
        </View>
        <SkeletonBlock width={42} height={42} radius={radii.pill} />
      </View>

      <StatsTilesSkeleton count={2} />

      <View style={styles.section}>
        <SkeletonBlock width={58} height={10} />
        <View style={styles.detailCard}>
          {[0, 1, 2].map((index) => (
            <View key={index} style={styles.detailLine}>
              <SkeletonBlock width={66} height={10} />
              <SkeletonBlock width={88} height={11} />
            </View>
          ))}
        </View>
      </View>

      <View style={styles.section}>
        <SkeletonBlock width={92} height={10} />
        <SkeletonRow avatar={false} right={false} />
        <SkeletonRow avatar={false} right={false} />
      </View>
    </SkeletonFrame>
  );
}

/** Edit form: heading block plus three labelled fields. */
export function FormSkeleton(): React.JSX.Element {
  return (
    <SkeletonFrame>
      <View style={styles.formCard}>
        <View style={styles.formHeading}>
          <SkeletonBlock width={38} height={38} radius={radii.pill} />
          <View style={styles.formHeadingText}>
            <SkeletonBlock width="42%" height={13} />
            <SkeletonBlock width="62%" height={9} />
          </View>
        </View>
        {[0, 1, 2].map((index) => (
          <View key={index} style={styles.field}>
            <SkeletonBlock width={54} height={9} />
            <SkeletonBlock height={52} radius={radii.md} />
          </View>
        ))}
      </View>
    </SkeletonFrame>
  );
}

const styles = StyleSheet.create({
  block: { backgroundColor: 'rgba(255, 255, 255, 0.55)' },
  skeleton: { gap: spacing.lg, paddingTop: spacing.sm },
  plainSection: { gap: spacing.sm, paddingTop: 0 },
  hero: {
    gap: spacing.md,
    padding: spacing.xl,
    borderRadius: radii.xl,
    backgroundColor: 'rgba(11, 110, 122, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.55)',
  },
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  heroStats: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.sm,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.32)',
  },
  heroStat: { flex: 1, gap: spacing.sm },
  quickRow: { flexDirection: 'row', alignItems: 'stretch', gap: spacing.sm },
  quickCard: {
    flex: 1,
    gap: spacing.sm,
    paddingVertical: spacing.md + 2,
    paddingHorizontal: 10,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.65)',
    backgroundColor: 'rgba(255, 255, 255, 0.4)',
  },
  section: { gap: spacing.sm },
  toolbar: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  toolbarField: { flex: 1 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radii.lg,
    backgroundColor: 'rgba(255, 255, 255, 0.4)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.65)',
  },
  rowText: { flex: 1, gap: spacing.sm },
  chartCard: {
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radii.lg,
    backgroundColor: 'rgba(255, 255, 255, 0.4)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.65)',
  },
  chart: { flexDirection: 'row', alignItems: 'flex-end', gap: 5, height: 112 },
  chartColumn: { flex: 1, justifyContent: 'flex-end' },
  tileRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  tile: {
    flex: 1,
    minWidth: 150,
    gap: spacing.sm,
    padding: spacing.lg,
    borderRadius: radii.lg,
    backgroundColor: 'rgba(255, 255, 255, 0.4)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.65)',
  },
  tileTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  detailCard: {
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radii.lg,
    backgroundColor: 'rgba(255, 255, 255, 0.4)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.65)',
  },
  detailLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  identityCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radii.xl,
    backgroundColor: 'rgba(11, 110, 122, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.55)',
  },
  identityText: { flex: 1, gap: spacing.sm },
  formCard: {
    gap: spacing.md,
    padding: spacing.xl,
    borderRadius: radii.lg,
    backgroundColor: 'rgba(255, 255, 255, 0.4)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.65)',
  },
  formHeading: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.xs },
  formHeadingText: { flex: 1, gap: spacing.sm },
  field: { gap: spacing.sm },
});
