/**
 * Screen shell: aurora canvas, safe-area padding, floating chrome, and built-in
 * loading / error / empty handling so no screen forgets a failure state.
 *
 * The online-only MVP treats a failed query as a full-screen retry prompt -
 * that is the honest behaviour when the backend is down.
 */

import React from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { describeError } from '@/lib/errors';
import { tapHaptic } from '@/lib/haptics';
import { colors, fonts, layout, radii, shadows, spacing } from '@/theme';
import { AuroraBackdrop } from './AuroraBackdrop';
import { Button } from './Button';
import { GlassSurface } from './Glass';
import { ArrowLeft, CircleAlert, Search, Sparkles } from './icons';
import { ScreenSkeleton } from './Skeleton';
import { Text } from './Text';

type BackdropVariant = 'default' | 'auth' | 'detail';

interface ScreenProps {
  children: React.ReactNode;
  /** Pass the query's isLoading to show the skeleton. */
  loading?: boolean;
  /** Custom body shape for the loading state; falls back to a generic skeleton. */
  skeleton?: React.ReactNode;
  /** Pass the query's error to show the retry card. */
  error?: unknown;
  /** Called by the retry button. */
  onRetry?: () => void;
  /** Pull-to-refresh. Provide `refreshing` too. */
  onRefresh?: () => void;
  refreshing?: boolean;
  /** Shown instead of children when `isEmpty`. */
  empty?: React.ReactNode;
  isEmpty?: boolean;
  /** Alternative to `empty` for the common centered title/message/action card. */
  emptyTitle?: string;
  emptyMessage?: string | null;
  emptyAction?: { label: string; onPress: () => void };
  /** Render children inside a ScrollView (default) or as a flex column. */
  scroll?: boolean;
  /** Set false when the screen renders its own SafeAreaView (e.g. modals). */
  safeArea?: boolean;
  header?: React.ReactNode;
  footer?: React.ReactNode;
  /** Floating action rendered above the tab capsule. */
  fab?: React.ReactNode;
  /** Reserve space for the floating tab capsule. */
  hasTabBar?: boolean;
  backdrop?: BackdropVariant;
}

export function Screen({
  children,
  loading = false,
  skeleton,
  error,
  onRetry,
  onRefresh,
  refreshing = false,
  empty,
  isEmpty = false,
  emptyTitle,
  emptyMessage,
  emptyAction,
  scroll = true,
  safeArea = true,
  header,
  footer,
  fab,
  hasTabBar = false,
  backdrop = 'default',
}: ScreenProps): React.JSX.Element {
  let body: React.ReactNode;

  if (loading) {
    body = skeleton ?? <ScreenSkeleton />;
  } else if (error) {
    const { title, message, notFound } = describeError(error);
    body = (
      <View style={styles.center}>
        <GlassSurface radius={radii.xl} padding={spacing.xl} style={styles.stateCard}>
          <View style={styles.stateContent}>
            <View style={[styles.stateIcon, notFound ? styles.emptyIcon : styles.errorIcon]}>
              {notFound ? (
                <Search size={25} color={colors.primary} strokeWidth={1.9} />
              ) : (
                <CircleAlert size={26} color={colors.danger} strokeWidth={1.9} />
              )}
            </View>
            <Text style={styles.stateTitle}>{title}</Text>
            <Text style={styles.stateMessage}>{message}</Text>
            {onRetry && !notFound ? (
              <Button label="Try again" onPress={onRetry} variant="secondary" />
            ) : null}
          </View>
        </GlassSurface>
      </View>
    );
  } else if (isEmpty) {
    body = (
      <View style={styles.center}>
        {empty ?? (
          <GlassSurface radius={radii.xl} padding={spacing.xl} style={styles.stateCard}>
            <View style={styles.stateContent}>
              <View style={[styles.stateIcon, styles.emptyIcon]}>
                <Sparkles size={25} color={colors.primary} strokeWidth={1.9} />
              </View>
              <Text style={styles.stateTitle}>{emptyTitle ?? 'Nothing here yet.'}</Text>
              {emptyMessage ? <Text style={styles.stateMessage}>{emptyMessage}</Text> : null}
              {emptyAction ? (
                <Button label={emptyAction.label} onPress={emptyAction.onPress} variant="primary" />
              ) : null}
            </View>
          </GlassSurface>
        )}
      </View>
    );
  } else {
    body = children;
  }

  const content = scroll ? (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={[
        styles.scrollContent,
        hasTabBar ? styles.scrollContentTabBar : null,
      ]}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      automaticallyAdjustKeyboardInsets={footer ? false : true}
      refreshControl={
        onRefresh ? (
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        ) : undefined
      }
    >
      <View style={styles.contentColumn}>
        {header}
        {body}
      </View>
    </ScrollView>
  ) : (
    <View style={styles.flex}>
      {header}
      <View style={styles.flex}>{body}</View>
    </View>
  );

  const shellContent = (
    <>
      {content}
      {footer ? (
        <View style={styles.footer}>
          <View style={styles.footerInner}>{footer}</View>
        </View>
      ) : null}
      {fab ? (
        <View pointerEvents="box-none" style={styles.fabLayer}>
          <View pointerEvents="box-none" style={styles.fabInner}>
            {fab}
          </View>
        </View>
      ) : null}
    </>
  );

  const shell = footer ? (
    <KeyboardAvoidingView
      style={styles.shell}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {shellContent}
    </KeyboardAvoidingView>
  ) : (
    <View style={styles.shell}>{shellContent}</View>
  );

  const inner = safeArea ? (
    <SafeAreaView edges={['top', 'bottom']} style={styles.flex}>
      {shell}
    </SafeAreaView>
  ) : (
    shell
  );

  return (
    <View style={styles.root}>
      <AuroraBackdrop variant={backdrop} />
      {inner}
    </View>
  );
}

interface ScreenHeaderProps {
  title: string;
  subtitle?: string | null;
  right?: React.ReactNode;
  /** Pass `<BackButton />` here for detail screens. */
  left?: React.ReactNode;
  /** Small line above the title, e.g. the date or account label. */
  eyebrow?: string | null;
}
export function ScreenHeader({
  title,
  subtitle,
  right,
  left,
  eyebrow,
}: ScreenHeaderProps): React.JSX.Element {
  return (
    <View style={styles.header}>
      <View style={styles.headerRow}>
        {left}
        <View style={styles.headerText}>
          {eyebrow ? <Text style={styles.headerEyebrow}>{eyebrow}</Text> : null}
          <Text style={styles.headerTitle} numberOfLines={2}>
            {title}
          </Text>
          {subtitle ? (
            <Text style={styles.headerSubtitle} numberOfLines={2}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        {right}
      </View>
    </View>
  );
}

/** Compact action used in headers ("New", "Edit", ...). */
export function ActionText({
  label,
  onPress,
  tone = 'primary',
}: {
  label: string;
  onPress: () => void;
  tone?: 'primary' | 'danger';
}): React.JSX.Element {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => {
        tapHaptic();
        onPress();
      }}
      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      style={({ pressed }) => [
        styles.action,
        tone === 'danger' ? styles.actionDangerBg : null,
        pressed ? styles.actionPressed : null,
      ]}
    >
      <Text style={[styles.actionText, tone === 'danger' ? styles.actionDanger : null]}>{label}</Text>
    </Pressable>
  );
}

/**
 * Compact empty card for list screens that should keep their search and filter
 * controls visible while showing that nothing matched.
 */
export function InlineEmptyState({
  title,
  message,
  actionLabel,
  onAction,
  icon,
}: {
  title: string;
  message?: string | null;
  actionLabel?: string;
  onAction?: () => void;
  icon?: React.ReactNode;
}): React.JSX.Element {
  return (
    <GlassSurface radius={radii.lg} padding={spacing.xl} blur={false} style={styles.inlineEmpty}>
      <View style={styles.inlineContent}>
        <View style={styles.inlineIcon}>
          {icon ?? <Search size={22} color={colors.primary} strokeWidth={1.9} />}
        </View>
        <Text style={styles.inlineTitle}>{title}</Text>
        {message ? <Text style={styles.inlineMessage}>{message}</Text> : null}
        {actionLabel && onAction ? (
          <Button label={actionLabel} onPress={onAction} variant="secondary" size="sm" />
        ) : null}
      </View>
    </GlassSurface>
  );
}

/** Round glass back control for pushed screens; falls back to the tab navigator. */
export function BackButton({ onPress }: { onPress?: () => void }): React.JSX.Element {
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Go back"
      onPress={() => {
        tapHaptic();
        if (onPress) {
          onPress();
          return;
        }
        if (router.canGoBack()) {
          router.back();
        } else {
          router.replace('/(tabs)/home');
        }
      }}
      style={({ pressed }) => [styles.back, pressed ? styles.backPressed : null]}
    >
      <ArrowLeft size={20} color={colors.text} strokeWidth={2.1} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  shell: { flex: 1 },
  scroll: { flex: 1 },
  scrollContent: {
    flexGrow: 1,
    padding: layout.screenPadding,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xxl,
  },
  scrollContentTabBar: {
    paddingBottom: layout.tabBarSpace,
  },
  contentColumn: {
    width: '100%',
    maxWidth: layout.maxContentWidth,
    alignSelf: 'center',
    gap: spacing.lg,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    minHeight: 280,
  },
  stateCard: {
    maxWidth: 400,
    width: '100%',
  },
  stateContent: {
    width: '100%',
    alignItems: 'center',
    gap: spacing.md,
  },
  stateIcon: {
    width: 58,
    height: 58,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  errorIcon: { backgroundColor: colors.dangerSoft },
  emptyIcon: { backgroundColor: colors.primarySoft },
  stateTitle: {
    fontFamily: fonts.display,
    fontSize: 23,
    lineHeight: 29,
    color: colors.text,
    textAlign: 'center',
    letterSpacing: -0.4,
  },
  stateMessage: {
    fontFamily: fonts.regular,
    fontSize: 14,
    color: colors.textMuted,
    textAlign: 'center',
    lineHeight: 21,
  },
  inlineEmpty: {
    width: '100%',
  },
  inlineContent: {
    width: '100%',
    alignItems: 'center',
    gap: spacing.sm,
  },
  inlineIcon: {
    width: 48,
    height: 48,
    borderRadius: radii.pill,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  inlineTitle: {
    fontFamily: fonts.display,
    fontSize: 21,
    lineHeight: 27,
    color: colors.text,
    textAlign: 'center',
    letterSpacing: -0.35,
  },
  inlineMessage: {
    fontFamily: fonts.regular,
    fontSize: 13.5,
    color: colors.textMuted,
    textAlign: 'center',
    lineHeight: 20,
    maxWidth: 360,
  },
  header: { paddingBottom: spacing.xs, paddingTop: spacing.xs },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  headerText: { flex: 1, gap: 2 },
  headerEyebrow: {
    fontFamily: fonts.semibold,
    fontSize: 10.5,
    letterSpacing: 1.3,
    textTransform: 'uppercase',
    color: colors.textMuted,
    marginBottom: 2,
  },
  headerTitle: {
    fontFamily: fonts.display,
    fontSize: 30,
    lineHeight: 36,
    color: colors.text,
    letterSpacing: -0.85,
  },
  headerSubtitle: {
    fontFamily: fonts.regular,
    fontSize: 13.5,
    color: colors.textMuted,
    lineHeight: 19,
  },
  footer: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.72)',
    backgroundColor: 'rgba(247, 253, 253, 0.82)',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    ...shadows.soft,
  },
  footerInner: {
    width: '100%',
    maxWidth: layout.maxContentWidth,
    alignSelf: 'center',
  },
  fabLayer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 30,
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  fabInner: {
    width: '100%',
    maxWidth: layout.maxContentWidth,
    paddingHorizontal: layout.screenPadding,
    paddingBottom: layout.tabBarSpace - spacing.xl,
    alignItems: 'flex-end',
  },
  back: {
    width: 42,
    height: 42,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.85)',
    backgroundColor: 'rgba(255, 255, 255, 0.6)',
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.soft,
  },
  backPressed: { opacity: 0.72, transform: [{ scale: 0.95 }] },
  action: {
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.6)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.82)',
  },
  actionDangerBg: { backgroundColor: colors.dangerSoft, borderColor: 'rgba(255, 255, 255, 0.55)' },
  actionPressed: { opacity: 0.65, transform: [{ scale: 0.97 }] },
  actionText: { fontFamily: fonts.bold, fontSize: 12.5, color: colors.primary },
  actionDanger: { color: colors.danger },
});
