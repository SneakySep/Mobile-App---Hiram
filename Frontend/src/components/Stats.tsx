import React from 'react';
import { StyleSheet, View } from 'react-native';
import type { ReactNode } from 'react';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, fonts, gradients, radii, spacing } from '@/theme';
import { parseMoney } from '@/lib/format';
import { GlassSurface } from './Glass';
import { Text } from './Text';

/**
 * Keep long money values readable in the narrow two-column tile grid. React
 * Native Web ignores `adjustsFontSizeToFit`, so pick a safe size up front and
 * leave the native auto-fit as a second line of defence.
 */
function tileValueSize(value: string): number {
  if (!/^[A-Z]{3}\s/.test(value)) return value.length > 8 ? 21 : 24;
  if (value.length >= 16) return 15;
  if (value.length >= 14) return 17;
  return 20;
}

/**
 * Fit a display money value into a known content width. React Native Web
 * ignores `adjustsFontSizeToFit`, so the web build needs an explicit size.
 * Manrope ExtraBold averages about 0.6em per character with tabular figures.
 */
export function fittedMoneySize(
  value: string,
  availableWidth: number,
  maxSize: number,
  minSize = 18,
): number {
  if (availableWidth <= 0) return maxSize;
  const estimated = availableWidth / Math.max(value.length, 1) / 0.6;
  return Math.max(minSize, Math.min(maxSize, Math.floor(estimated)));
}

export function StatTile({
  label,
  value,
  hint,
  tone = 'default',
  icon,
}: {
  label: string;
  value: string;
  hint?: string | null;
  tone?: 'default' | 'danger' | 'success';
  icon?: ReactNode;
}): React.JSX.Element {
  const color = tone === 'danger' ? colors.danger : tone === 'success' ? colors.success : colors.text;
  const valueSize = tileValueSize(value);

  return (
    <GlassSurface
      radius={radii.lg}
      blur={false}
      tone="regular"
      style={styles.tileOuter}
      contentStyle={styles.tile}
    >
      <View style={styles.tileTop}>
        <Text style={styles.tileLabel}>{label}</Text>
        {icon ? <View style={styles.tileIcon}>{icon}</View> : null}
      </View>
      <Text
        style={[styles.tileValue, { color, fontSize: valueSize, lineHeight: valueSize + 5 }]}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.7}
      >
        {value}
      </Text>
      {hint ? <Text style={styles.tileHint}>{hint}</Text> : null}
    </GlassSurface>
  );
}

/** Horizontal ratio bar, e.g. how much has been collected. */
export function ProgressBar({
  ratio,
  tone = 'primary',
}: {
  ratio: number;
  tone?: 'primary' | 'light';
}): React.JSX.Element {
  const clamped = Math.max(0, Math.min(1, Number.isFinite(ratio) ? ratio : 0));

  return (
    <View style={[styles.track, tone === 'light' ? styles.trackLight : null]}>
      <LinearGradient
        colors={
          tone === 'light'
            ? ['rgba(255, 255, 255, 0.95)', colors.auroraMint]
            : gradients.lagoon
        }
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={[styles.fill, { width: `${clamped * 100}%` }]}
      />
    </View>
  );
}

/**
 * Plain-View bar chart of collections per day - no chart dependency, so the
 * web bundle stays small and rendering is predictable.
 */
export function CollectionChart({
  points,
}: {
  points: { label: string; value: string | number }[];
}): React.JSX.Element {
  const max = points.reduce<number>((acc, point) => Math.max(acc, parseMoney(point.value)), 0);

  if (points.length === 0 || max <= 0) {
    return (
      <View style={styles.emptyChart}>
        <Text style={styles.emptyChartText}>No payments recorded in the last 14 days.</Text>
      </View>
    );
  }

  return (
    <View style={styles.chart}>
      {points.map((point, index) => {
        const value = parseMoney(point.value);
        const height = value <= 0 ? 3 : Math.max(5, Math.round((value / max) * 106));
        const isPeak = value === max;

        return (
          <View key={`${point.label}-${index}`} style={styles.chartColumn}>
            <View style={styles.chartBarWrap}>
              <View style={styles.chartTrack}>
                <LinearGradient
                  colors={
                    isPeak
                      ? gradients.lagoon
                      : ['rgba(11, 110, 122, 0.34)', 'rgba(116, 192, 255, 0.2)']
                  }
                  start={{ x: 0, y: 0 }}
                  end={{ x: 0, y: 1 }}
                  style={[styles.chartBar, { height }]}
                />
              </View>
            </View>
            <Text style={styles.chartLabel} numberOfLines={1}>
              {point.label}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  tileOuter: { flex: 1, minWidth: 150 },
  tile: { padding: spacing.lg, gap: 5 },
  tileTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  tileIcon: {
    width: 28,
    height: 28,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.52)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.7)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileLabel: {
    fontFamily: fonts.bold,
    fontSize: 10,
    letterSpacing: 1.05,
    textTransform: 'uppercase',
    color: colors.textMuted,
  },
  tileValue: {
    fontFamily: fonts.displayBold,
    letterSpacing: -0.8,
    fontVariant: ['tabular-nums'],
  },
  tileHint: { fontFamily: fonts.regular, fontSize: 12, color: colors.textMuted, lineHeight: 17 },
  track: {
    height: 8,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.42)',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.55)',
  },
  trackLight: {
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  fill: { height: '100%', borderRadius: radii.pill },
  chart: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 5,
    height: 146,
    paddingTop: spacing.sm,
  },
  chartColumn: { flex: 1, alignItems: 'center', gap: 5, height: '100%' },
  chartBarWrap: { flex: 1, width: '100%', alignItems: 'center' },
  chartTrack: {
    flex: 1,
    width: '78%',
    maxWidth: 22,
    justifyContent: 'flex-end',
    alignItems: 'center',
    borderRadius: 7,
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
    overflow: 'hidden',
  },
  chartBar: { width: '100%', borderRadius: 7 },
  chartLabel: { fontFamily: fonts.semibold, fontSize: 9.5, color: colors.textMuted },
  emptyChart: {
    paddingVertical: spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.md,
    backgroundColor: 'rgba(255, 255, 255, 0.42)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.6)',
  },
  emptyChartText: { fontFamily: fonts.regular, fontSize: 13, color: colors.textMuted, textAlign: 'center' },
});
