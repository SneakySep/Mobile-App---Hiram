/**
 * Recover an account with the one-time code saved from Profile. The server
 * hashes codes, allows one use, and revokes every session on success.
 */

import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ApiError } from '@/api/client';
import { authApi } from '@/api/auth';
import { Button, Card } from '@/components/Button';
import { Field } from '@/components/Field';
import { BackButton, Screen, ScreenHeader } from '@/components/Screen';
import { Text } from '@/components/Text';
import { TriangleAlert } from '@/components/icons';
import { notify } from '@/lib/dialogs';
import { errorHaptic, successHaptic } from '@/lib/haptics';
import {
  email as validateEmail,
  mergeErrors,
  password as validatePassword,
  required,
  type FieldErrors,
} from '@/lib/validation';
import { colors, fonts, spacing } from '@/theme';

export default function ForgotPasswordScreen(): React.JSX.Element {
  const router = useRouter();

  const [email, setEmail] = React.useState('');
  const [code, setCode] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [confirm, setConfirm] = React.useState('');
  const [errors, setErrors] = React.useState<FieldErrors>({});
  const [formError, setFormError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  const onSubmit = async (): Promise<void> => {
    const emailIssue = required(email, 'Email') ?? validateEmail(email);
    const codeIssue = required(code, 'Recovery code');
    const passwordIssue = validatePassword(password);

    const local: FieldErrors = {
      ...(emailIssue !== null ? { email: emailIssue } : {}),
      ...(codeIssue !== null ? { recoveryCode: codeIssue } : {}),
      ...(passwordIssue !== null ? { password: passwordIssue } : {}),
    };

    if (confirm === '') {
      local.confirmPassword = 'Confirm your new password.';
    } else if (password !== confirm) {
      local.confirmPassword = 'Passwords do not match.';
    }

    setErrors(local);
    setFormError(null);
    if (Object.keys(local).length > 0) return;

    setSubmitting(true);
    try {
      await authApi.recover({
        email: email.trim(),
        recoveryCode: code.trim(),
        password,
      });
      successHaptic();
      notify('Password updated', 'Sign in with your new password.');
      router.replace('/login');
    } catch (error) {
      errorHaptic();
      const apiError = error instanceof ApiError ? error : null;
      setErrors(mergeErrors(local, apiError?.fields ?? {}));
      setFormError(apiError?.message ?? 'Could not reset the password. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Screen
      backdrop="auth"
      header={
        <ScreenHeader
          eyebrow="Account"
          title="Recover access"
          subtitle="Use the recovery code you saved."
          left={<BackButton onPress={() => router.back()} />}
        />
      }
      footer={
        <Button
          label={submitting ? 'Updating…' : 'Set new password'}
          onPress={() => void onSubmit()}
          loading={submitting}
          disabled={submitting}
          fullWidth
        />
      }
    >
      <Card style={styles.gap} tone="strong">
        <Text style={styles.note}>
          Enter the email for this ledger and the recovery code from Profile → Account →
          Recovery code. Codes work once and sign out every device.
        </Text>

        <Field
          label="Email"
          value={email}
          onChangeText={setEmail}
          error={errors.email}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          placeholder="you@example.com"
        />
        <Field
          label="Recovery code"
          value={code}
          onChangeText={setCode}
          error={errors.recoveryCode}
          autoCapitalize="characters"
          autoCorrect={false}
          placeholder="XXXXX-XXXXX-XXXXX-XXXXX"
        />
        <Field
          label="New password"
          value={password}
          onChangeText={setPassword}
          error={errors.password}
          hint="At least 8 characters."
          secureTextEntry
          autoCapitalize="none"
          autoComplete="new-password"
          placeholder="••••••••"
        />
        <Field
          label="Confirm new password"
          value={confirm}
          onChangeText={setConfirm}
          error={errors.confirmPassword}
          secureTextEntry
          autoCapitalize="none"
          autoComplete="new-password"
          placeholder="Repeat the new password"
        />

        {formError !== null ? (
          <View style={styles.errorRow}>
            <TriangleAlert size={15} color={colors.danger} strokeWidth={2} />
            <Text style={styles.errorText}>{formError}</Text>
          </View>
        ) : null}
      </Card>

      <Text style={styles.footnote}>
        No recovery code? Sign in and create one from Profile, or ask the person who runs
        this server to use the admin reset command.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  gap: { gap: spacing.md },
  note: {
    fontFamily: fonts.regular,
    fontSize: 12.5,
    lineHeight: 19,
    color: colors.textMuted,
  },
  errorRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.xs },
  errorText: {
    flex: 1,
    fontFamily: fonts.medium,
    fontSize: 12,
    lineHeight: 18,
    color: colors.danger,
  },
  footnote: {
    fontFamily: fonts.regular,
    fontSize: 11.5,
    lineHeight: 17,
    color: colors.textMuted,
    textAlign: 'center',
    paddingHorizontal: spacing.md,
  },
});