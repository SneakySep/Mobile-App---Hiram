/**
 * Root layout: providers + the auth gate.
 *
 * The gate is deliberately not a redirect-on-mount trick. While the session is
 * unknown we render a splash; once it resolves we register only the routes the
 * session is allowed to see, so an unauthenticated user can never land on a
 * data screen even by typing the URL.
 */

import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { LinearGradient } from 'expo-linear-gradient';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import {
  Manrope_400Regular,
  Manrope_500Medium,
  Manrope_600SemiBold,
  Manrope_700Bold,
  Manrope_800ExtraBold,
} from '@expo-google-fonts/manrope';
import { AuthProvider, queryClient, useAuth } from '@/auth/AuthContext';
import { AuroraBackdrop } from '@/components/AuroraBackdrop';
import { useNotificationTap } from '@/lib/useNotificationTap';
import { colors, fonts, gradients, shadows, spacing } from '@/theme';

export { RouteErrorBoundary as ErrorBoundary } from '@/components/RouteErrorBoundary';

export default function RootLayout(): React.JSX.Element {
  const [fontsLoaded, fontError] = useFonts({
    Manrope_400Regular,
    Manrope_500Medium,
    Manrope_600SemiBold,
    Manrope_700Bold,
    Manrope_800ExtraBold,
  });

  if (!fontsLoaded && !fontError) {
    return <Splash message="Preparing your ledger…" />;
  }

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <StatusBar style="dark" />
          <Gate />
        </AuthProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

function Gate(): React.JSX.Element {
  const { status } = useAuth();
  useNotificationTap();

  if (status === 'bootstrapping') {
    return <Splash message="Opening your ledger…" />;
  }

  const signedIn = status === 'signedIn';

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen name="index" />
      <Stack.Protected guard={signedIn}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="debt" />
        <Stack.Screen name="person" />
        <Stack.Screen name="password" />
        <Stack.Screen name="recovery-code" />
        <Stack.Screen name="delete-account" />
        <Stack.Screen name="trash" />
      </Stack.Protected>
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
    </Stack>
  );
}

function Splash({ message }: { message: string }): React.JSX.Element {
  return (
    <View style={styles.splash}>
      <AuroraBackdrop variant="auth" />
      <View style={styles.splashContent}>
        <View style={styles.brandMarkShadow}>
          <View style={styles.brandMark}>
            <LinearGradient
              colors={gradients.lagoon}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
            <Text style={styles.brandGlyph}>H</Text>
          </View>
        </View>
        <Text style={styles.brand}>Hiram</Text>
        <Text style={styles.tagline}>Your private lending ledger</Text>
        <ActivityIndicator style={styles.spinner} color={colors.primary} />
        <Text style={styles.loadingMessage}>{message}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  splash: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  splashContent: {
    alignItems: 'center',
    gap: spacing.xs,
    padding: spacing.xl,
  },
  brandMarkShadow: {
    width: 66,
    height: 66,
    borderRadius: 22,
    marginBottom: spacing.md,
    ...shadows.glow,
  },
  brandMark: {
    flex: 1,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.45)',
  },
  brandGlyph: {
    color: colors.primaryText,
    fontFamily: fonts.displayBold,
    fontSize: 33,
  },
  brand: {
    fontFamily: fonts.displayBold,
    fontSize: 36,
    letterSpacing: -1.1,
    color: colors.text,
  },
  tagline: {
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.textMuted,
    letterSpacing: 0.15,
  },
  spinner: { marginTop: spacing.xl },
  loadingMessage: {
    fontFamily: fonts.regular,
    fontSize: 12,
    color: colors.textFaint,
    marginTop: spacing.xs,
  },
});
