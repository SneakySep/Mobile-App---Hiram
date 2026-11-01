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

export function ScreenSkeleton(): React.JSX.Element {
  return (
    <View style={styles.skeleton}>
      <View style={styles.skeletonHeader}>
        <SkeletonBlock width={54} height={9} />
        <SkeletonBlock width="62%" height={30} radius={radii.md} />
        <SkeletonBlock width="44%" height={11} />
      </View>

      <View style={styles.hero}>
        <SkeletonBlock width="36%" height={10} />
        <SkeletonBlock width="70%" height={38} radius={radii.md} />
        <SkeletonBlock width="100%" height={8} />
        <SkeletonBlock width="52%" height={10} />
      </View>

      <View style={styles.list}>
        {[0, 1, 2].map((index) => (
          <View key={index} style={styles.row}>
            <SkeletonBlock width={44} height={44} radius={radii.pill} />
            <View style={styles.rowText}>
              <SkeletonBlock width="58%" height={13} />
              <SkeletonBlock width="38%" height={10} />
            </View>
            <SkeletonBlock width={64} height={14} />
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  block: { backgroundColor: 'rgba(255, 255, 255, 0.55)' },
  skeleton: { gap: spacing.lg, paddingTop: spacing.sm },
  skeletonHeader: { gap: spacing.sm },
  hero: {
    gap: spacing.md,
    padding: spacing.xl,
    borderRadius: radii.xl,
    backgroundColor: 'rgba(255, 255, 255, 0.4)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.65)',
  },
  list: { gap: spacing.sm },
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
});
