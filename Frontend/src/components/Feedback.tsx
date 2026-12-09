import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import { mutationErrorMessage, describeError } from '@/lib/errors';
import { colors, fonts, radii, spacing } from '@/theme';
import { Button } from './Button';
import { GlassSurface } from './Glass';
import { CircleAlert, X } from './icons';
import { Text } from './Text';

/**
 * A section-sized failure card. Use this when the rest of the screen still has
 * usable data, so the whole page does not have to disappear behind one query.
 */
export function InlineError({
  error,
  title,
  onRetry,
  style,
}: {
  error: unknown;
  title?: string;
  onRetry?: () => void;
  style?: StyleProp<ViewStyle>;
}): React.JSX.Element {
  const description = describeError(error);

  return (
    <View
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      testID="inline-error"
      style={style}
    >
      <GlassSurface radius={radii.lg} padding={spacing.lg} blur={false}>
        <View style={styles.inline}>
          <View style={styles.inlineHeader}>
            <View style={styles.inlineIcon}>
              <CircleAlert size={19} color={colors.danger} strokeWidth={1.9} />
            </View>
            <View style={styles.inlineCopy}>
              <Text style={styles.inlineTitle}>{title ?? description.title}</Text>
              <Text style={styles.inlineMessage}>{description.message}</Text>
            </View>
          </View>
          {onRetry && !description.notFound ? (
            <Button label="Try again" variant="secondary" size="sm" onPress={onRetry} />
          ) : null}
        </View>
      </GlassSurface>
    </View>
  );
}

/**
 * Dismissible failure banner for forms. Field-level validation is already shown
 * under the inputs, so those errors are intentionally not repeated here.
 */
export function ErrorBanner({
  error,
  title = 'Could not save',
  onDismiss,
  style,
}: {
  error: unknown;
  title?: string;
  onDismiss?: () => void;
  style?: StyleProp<ViewStyle>;
}): React.JSX.Element | null {
  const message = mutationErrorMessage(error);
  if (message === null) return null;

  return (
    <View
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      testID="error-banner"
      style={[styles.banner, style]}
    >
      <View style={styles.bannerIcon}>
        <CircleAlert size={16} color={colors.danger} strokeWidth={2} />
      </View>
      <View style={styles.bannerCopy}>
        <Text style={styles.bannerTitle}>{title}</Text>
        <Text style={styles.bannerMessage}>{message}</Text>
      </View>
      {onDismiss ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Dismiss error"
          hitSlop={10}
          onPress={onDismiss}
          style={({ pressed }) => (pressed ? styles.dismissPressed : null)}
        >
          <X size={15} color={colors.danger} strokeWidth={2.2} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  inline: { gap: spacing.md },
  inlineHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  inlineIcon: {
    width: 38,
    height: 38,
    borderRadius: radii.pill,
    backgroundColor: colors.dangerSoft,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  inlineCopy: { flex: 1, gap: 2 },
  inlineTitle: { fontFamily: fonts.bold, fontSize: 14, color: colors.text },
  inlineMessage: {
    fontFamily: fonts.regular,
    fontSize: 12.5,
    color: colors.textMuted,
    lineHeight: 18,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.dangerSoft,
    borderWidth: 1,
    borderColor: 'rgba(201, 54, 43, 0.16)',
  },
  bannerIcon: {
    width: 28,
    height: 28,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerCopy: { flex: 1, gap: 1 },
  bannerTitle: { fontFamily: fonts.bold, fontSize: 12.5, color: colors.danger },
  bannerMessage: {
    fontFamily: fonts.regular,
    fontSize: 12.5,
    color: colors.danger,
    lineHeight: 18,
  },
  dismissPressed: { opacity: 0.55 },
});
