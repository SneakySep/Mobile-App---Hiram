/**
 * Sign in. Also the landing point after a forced sign-out, so it surfaces the
 * reason (expired token vs. unreachable server) above the form.
 */

import React from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Link } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ApiError } from '@/api/client';
import { useAuth } from '@/auth/AuthContext';
import { AuroraBackdrop } from '@/components/AuroraBackdrop';
import { Button } from '@/components/Button';
import { Field } from '@/components/Field';
import { GlassSurface } from '@/components/Glass';
import { Text } from '@/components/Text';
import { Server, ShieldCheck, TriangleAlert } from '@/components/icons';
import { email as validateEmail, required, mergeErrors, type FieldErrors } from '@/lib/validation';
import { colors, fonts, gradients, radii, shadows, spacing } from '@/theme';

export default function LoginScreen(): React.JSX.Element {
  const { signIn, signedOutReason, consumeSignedOutReason } = useAuth();
  const [emailValue, setEmailValue] = React.useState('');
  const [passwordValue, setPasswordValue] = React.useState('');
  const [errors, setErrors] = React.useState<FieldErrors>({});
  const [formError, setFormError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  const onSubmit = async (): Promise<void> => {
    consumeSignedOutReason();

    const emailIssue = required(emailValue, 'Email') ?? validateEmail(emailValue);
    const passwordIssue = required(passwordValue, 'Password');

    const local: FieldErrors = {
      ...(emailIssue !== null ? { email: emailIssue } : {}),
      ...(passwordIssue !== null ? { password: passwordIssue } : {}),
    };

    setErrors(local);
    setFormError(null);

    if (local.email !== undefined || local.password !== undefined) {
      return;
    }

    setSubmitting(true);
    try {
      await signIn({ email: emailValue.trim(), password: passwordValue });
      // The root layout's gate swaps the stack; nothing else to do here.
    } catch (error) {
      const apiError = error instanceof ApiError ? error : null;
      setErrors(mergeErrors({}, apiError?.fields ?? {}));
      setFormError(apiError?.message ?? 'Could not sign in. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <AuroraBackdrop variant="auth" />
      <KeyboardAvoidingView
        style={styles.flex}
        enabled={Platform.OS === 'ios'}
        behavior="padding"
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="always"
          keyboardDismissMode="on-drag"
        >
          <View style={styles.brandBlock}>
            <View style={styles.brandMarkShadow}>
              <View style={styles.brandMark}>
                <LinearGradient
                  pointerEvents="none"
                  colors={gradients.lagoon}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={StyleSheet.absoluteFill}
                />
                <LinearGradient
                  pointerEvents="none"
                  colors={['rgba(255, 255, 255, 0.4)', 'rgba(255, 255, 255, 0)']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 0.5, y: 1 }}
                  style={StyleSheet.absoluteFill}
                />
                <Text style={styles.brandGlyph}>H</Text>
              </View>
            </View>
            <Text style={styles.brand}>Hiram</Text>
            <Text style={styles.tagline}>Your private lending ledger.</Text>
          </View>

          {signedOutReason !== null ? (
            <View style={styles.notice}>
              <TriangleAlert size={17} color={colors.warning} strokeWidth={2} />
              <Text style={styles.noticeText}>{signedOutReason}</Text>
            </View>
          ) : null}

          <GlassSurface
            radius={radii.xxl}
            tone="strong"
            style={styles.formSurface}
            contentStyle={styles.formCard}
          >
            <View style={styles.formHeader}>
              <Text style={styles.formTitle}>Welcome back</Text>
              <Text style={styles.formSubtitle}>Sign in to see what is still owed.</Text>
            </View>

            <View style={styles.form}>
              <Field
                label="Email"
                value={emailValue}
                onChangeText={setEmailValue}
                error={errors.email}
                autoCapitalize="none"
                autoComplete="email"
                keyboardType="email-address"
                placeholder="you@example.com"
              />
              <Field
                label="Password"
                value={passwordValue}
                onChangeText={setPasswordValue}
                error={errors.password}
                secureTextEntry
                autoCapitalize="none"
                autoComplete="password"
                placeholder="••••••••"
                onSubmitEditing={() => void onSubmit()}
              />

              <View style={styles.forgotRow}>
                <Link href="/(auth)/forgot-password" style={styles.forgotLink}>
                  Forgot password?
                </Link>
              </View>

              {formError !== null ? (
                <View style={styles.formErrorRow}>
                  <TriangleAlert size={15} color={colors.danger} strokeWidth={2} />
                  <Text style={styles.formError}>{formError}</Text>
                </View>
              ) : null}

              <Button label="Sign in" fullWidth loading={submitting} onPress={() => void onSubmit()} />
            </View>
          </GlassSurface>

          <View style={styles.trustRow}>
            <ShieldCheck size={14} color={colors.textMuted} strokeWidth={1.9} />
            <Text style={styles.trustText}>Private by design</Text>
            <View style={styles.trustDot} />
            <Server size={14} color={colors.textMuted} strokeWidth={1.9} />
            <Text style={styles.trustText}>Self-hosted</Text>
          </View>

          <View style={styles.footer}>
            <Text style={styles.footerText}>New here? </Text>
            <Link href="/(auth)/register" style={styles.link} onPress={consumeSignedOutReason}>
              Create an account
            </Link>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  content: {
    flexGrow: 1,
    padding: spacing.xl,
    paddingTop: spacing.xxxl,
    paddingBottom: spacing.xxl,
    gap: spacing.lg,
    maxWidth: 460,
    width: '100%',
    alignSelf: 'center',
  },
  brandBlock: { alignItems: 'center', gap: 2, marginBottom: spacing.sm },
  brandMarkShadow: {
    width: 68,
    height: 68,
    borderRadius: 24,
    marginBottom: spacing.md,
    ...shadows.glow,
  },
  brandMark: {
    flex: 1,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.45)',
  },
  brandGlyph: { fontFamily: fonts.displayBold, fontSize: 34, color: colors.primaryText },
  brand: { fontFamily: fonts.displayBold, fontSize: 38, letterSpacing: -1.2, color: colors.text },
  tagline: {
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.textMuted,
    letterSpacing: 0.1,
  },
  notice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    backgroundColor: colors.warningSoft,
    borderColor: 'rgba(255, 255, 255, 0.62)',
    borderWidth: 1,
    borderRadius: radii.md,
    padding: spacing.md,
  },
  noticeText: { flex: 1, fontFamily: fonts.regular, fontSize: 12.5, color: colors.warning, lineHeight: 18 },
  formSurface: { width: '100%' },
  formCard: { padding: spacing.xl, gap: spacing.lg },
  formHeader: { gap: 3, marginBottom: spacing.lg },
  formTitle: {
    fontFamily: fonts.displayBold,
    fontSize: 27,
    lineHeight: 33,
    letterSpacing: -0.7,
    color: colors.text,
  },
  formSubtitle: { fontFamily: fonts.regular, fontSize: 13, color: colors.textMuted },
  form: { gap: spacing.md },
  formErrorRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    padding: spacing.sm + 2,
    borderRadius: radii.sm,
    backgroundColor: colors.dangerSoft,
    borderWidth: 1,
    borderColor: 'rgba(201, 54, 43, 0.16)',
  },
  formError: { flex: 1, fontFamily: fonts.medium, fontSize: 12.5, color: colors.danger, lineHeight: 18 },
  forgotRow: { alignItems: 'flex-end', marginTop: -spacing.xs },
  forgotLink: { fontFamily: fonts.semibold, fontSize: 12.5, color: colors.primary },
  trustRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    flexWrap: 'wrap',
  },
  trustText: { fontFamily: fonts.regular, fontSize: 11.5, color: colors.textMuted },
  trustDot: {
    width: 3,
    height: 3,
    borderRadius: 2,
    backgroundColor: colors.textFaint,
    marginHorizontal: 4,
  },
  footer: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginTop: spacing.xs },
  footerText: { fontFamily: fonts.regular, fontSize: 13.5, color: colors.textMuted },
  link: { fontFamily: fonts.bold, fontSize: 13.5, color: colors.primary },
});
