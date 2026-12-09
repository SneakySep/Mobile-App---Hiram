import React from 'react';
import { StyleSheet, View } from 'react-native';
import type { ErrorBoundaryProps } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Button } from './Button';
import { Text } from './Text';
import { CircleAlert } from './icons';
import { colors, fonts, radii, spacing } from '@/theme';

/**
 * Last-resort recovery screen for an unexpected render crash. Query failures
 * are handled inline by each screen; this only catches programming errors that
 * would otherwise leave Expo's development overlay (or a blank page).
 */
export function RouteErrorBoundary({ error, retry }: ErrorBoundaryProps): React.JSX.Element {
  return (
    <View style={styles.root}>
      <LinearGradient
        colors={[colors.background, colors.backgroundDeep]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <View style={styles.content}>
        <View style={styles.icon}>
          <CircleAlert size={28} color={colors.danger} strokeWidth={1.9} />
        </View>
        <Text style={styles.eyebrow}>Something broke</Text>
        <Text style={styles.title}>This screen could not open</Text>
        <Text style={styles.message}>
          {error.message || 'An unexpected error interrupted the page.'}
        </Text>
        <Button label="Try again" onPress={() => void retry()} fullWidth />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  content: {
    width: '100%',
    maxWidth: 420,
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.xl,
    borderRadius: radii.xl,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.72)',
    backgroundColor: 'rgba(255, 255, 255, 0.5)',
  },
  icon: {
    width: 58,
    height: 58,
    borderRadius: radii.pill,
    backgroundColor: colors.dangerSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  eyebrow: {
    fontFamily: fonts.bold,
    fontSize: 10.5,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    color: colors.danger,
  },
  title: {
    fontFamily: fonts.display,
    fontSize: 24,
    lineHeight: 30,
    letterSpacing: -0.5,
    color: colors.text,
    textAlign: 'center',
  },
  message: {
    fontFamily: fonts.regular,
    fontSize: 13.5,
    lineHeight: 20,
    color: colors.textMuted,
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
});