/**
 * Create the account. Backend rules: name 2-80, valid email, password 8-100,
 * three-letter currency code (defaults to PHP).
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
import { Segmented } from '@/components/Choice';
import { Field } from '@/components/Field';
import { GlassSurface } from '@/components/Glass';
import { Text } from '@/components/Text';
import { ShieldCheck, TriangleAlert, WalletCards } from '@/components/icons';
import {
  currency as validateCurrency,
  email as validateEmail,
  maxLength,
  mergeErrors,
  password as validatePassword,
  required,
  type FieldErrors,
} from '@/lib/validation';
import { colors, fonts, gradients, radii, shadows, spacing } from '@/theme';

const SUGGESTED_CURRENCIES = ['PHP', 'USD', 'EUR', 'JPY'];
const CURRENCY_OPTIONS = SUGGESTED_CURRENCIES.map((code) => ({ value: code, label: code }));

export default function RegisterScreen(): React.JSX.Element {
  const { signUp } = useAuth();
  const [name, setName] = React.useState('');
  const [emailValue, setEmailValue] = React.useState('');
  const [passwordValue, setPasswordValue] = React.useState('');
  const [currency, setCurrency] = React.useState('PHP');
  const [errors, setErrors] = React.useState<FieldErrors>({});
  const [formError, setFormError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  const onSubmit = async (): Promise<void> => {
    const nameIssue = required(name, 'Name', 2) ?? maxLength(name, 80, 'Name');
    const emailIssue = required(emailValue, 'Email') ?? validateEmail(emailValue);
    const passwordIssue = validatePassword(passwordValue);
    const trimmedCurrency = currency.trim().toUpperCase();
    const currencyIssue = validateCurrency(currency);

    const local: FieldErrors = {
      ...(nameIssue !== null ? { name: nameIssue } : {}),
      ...(emailIssue !== null ? { email: emailIssue } : {}),
      ...(passwordIssue !== null ? { password: passwordIssue } : {}),
      ...(currencyIssue !== null ? { currency: currencyIssue } : {}),
    };
    setErrors(local);
    setFormError(null);
    if (Object.keys(local).length > 0) {
      return;
    }

    setSubmitting(true);
    try {
      await signUp({
        name: name.trim(),
        email: emailValue.trim(),
        password: passwordValue,
        currency: trimmedCurrency,
      });
    } catch (error) {
      const apiError = error instanceof ApiError ? error : null;
      setErrors(mergeErrors({}, apiError?.fields ?? {}));
      setFormError(apiError?.message ?? 'Could not create the account. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const selectedCurrency = SUGGESTED_CURRENCIES.includes(currency.toUpperCase()) ? currency.toUpperCase() : '';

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
          <View style={styles.headerBlock}>
            <View style={styles.markShadow}>
              <View style={styles.mark}>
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
                <ShieldCheck
                  size={27}
                  color={colors.primaryText}
                  strokeWidth={1.9}
                  style={styles.markGlyph}
                />
              </View>
            </View>
            <Text style={styles.title}>Create your ledger</Text>
            <Text style={styles.subtitle}>
              A calm place to track what you lend and what comes back.
            </Text>
          </View>

          <GlassSurface
            radius={radii.xxl}
            tone="strong"
            style={styles.formSurface}
            contentStyle={styles.formCard}
          >
            <View style={styles.form}>
              <Field
                label="Name"
                value={name}
                onChangeText={setName}
                error={errors.name}
                autoCapitalize="words"
                autoComplete="name"
                placeholder="Juan Dela Cruz"
              />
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
                hint="At least 8 characters."
                secureTextEntry
                autoCapitalize="none"
                autoComplete="new-password"
                placeholder="••••••••"
              />

              <View style={styles.currencyBlock}>
                <View style={styles.currencyHeading}>
                  <View style={styles.currencyIcon}>
                    <WalletCards size={16} color={colors.primary} strokeWidth={1.9} />
                  </View>
                  <Text style={styles.currencyLabel}>Display currency</Text>
                </View>
                <Field
                  label="Currency code"
                  value={currency}
                  onChangeText={setCurrency}
                  error={errors.currency}
                  hint="3-letter code, e.g. PHP."
                  autoCapitalize="characters"
                  maxLength={3}
                  placeholder="PHP"
                />
                <Segmented options={CURRENCY_OPTIONS} value={selectedCurrency} onChange={setCurrency} />
              </View>

              {formError !== null ? (
                <View style={styles.formErrorRow}>
                  <TriangleAlert size={15} color={colors.danger} strokeWidth={2} />
                  <Text style={styles.formError}>{formError}</Text>
                </View>
              ) : null}

              <Button label="Create account" fullWidth loading={submitting} onPress={() => void onSubmit()} />
            </View>
          </GlassSurface>

          <View style={styles.footer}>
            <Text style={styles.footerText}>Already have an account? </Text>
            <Link href="/(auth)/login" style={styles.link}>
              Sign in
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
  headerBlock: { alignItems: 'center', gap: 4, marginBottom: spacing.xs },
  markShadow: {
    width: 64,
    height: 64,
    borderRadius: 22,
    marginBottom: spacing.sm,
    ...shadows.glow,
  },
  mark: {
    flex: 1,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.45)',
  },
  // The gradient layers are absolutely positioned, so lift the icon above them.
  markGlyph: { position: 'relative', zIndex: 1 },
  title: {
    fontFamily: fonts.displayBold,
    fontSize: 30,
    lineHeight: 36,
    letterSpacing: -0.9,
    color: colors.text,
    textAlign: 'center',
  },
  subtitle: {
    fontFamily: fonts.regular,
    fontSize: 13,
    color: colors.textMuted,
    textAlign: 'center',
    lineHeight: 19,
    maxWidth: 320,
  },
  formSurface: { width: '100%' },
  formCard: { padding: spacing.xl },
  form: { gap: spacing.md },
  currencyBlock: { gap: spacing.sm, paddingTop: spacing.xs },
  currencyHeading: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  currencyIcon: {
    width: 28,
    height: 28,
    borderRadius: radii.pill,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  currencyLabel: {
    fontFamily: fonts.bold,
    fontSize: 10.5,
    color: colors.textMuted,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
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
  footer: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginTop: spacing.sm },
  footerText: { fontFamily: fonts.regular, fontSize: 13.5, color: colors.textMuted },
  link: { fontFamily: fonts.bold, fontSize: 13.5, color: colors.primary },
});
