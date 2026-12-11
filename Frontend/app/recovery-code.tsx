/**
 * Generate a one-time recovery code. The server stores only a bcrypt hash, so
 * this is the only time the code is shown; generating again invalidates the old
 * code and requires the current password.
 */

import React from 'react';
import { Platform, Share, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ApiError } from '@/api/client';
import { authApi } from '@/api/auth';
import { useAuth } from '@/auth/AuthContext';
import { Button, Card } from '@/components/Button';
import { Field } from '@/components/Field';
import { BackButton, Screen, ScreenHeader } from '@/components/Screen';
import { Text } from '@/components/Text';
import { KeyRound, TriangleAlert } from '@/components/icons';
import { notify } from '@/lib/dialogs';
import { errorHaptic, successHaptic } from '@/lib/haptics';
import { mergeErrors, required, type FieldErrors } from '@/lib/validation';
import { colors, fonts, spacing } from '@/theme';

export default function RecoveryCodeScreen(): React.JSX.Element {
  const router = useRouter();
  const { user, refreshUser } = useAuth();

  const [password, setPassword] = React.useState('');
  const [code, setCode] = React.useState<string | null>(null);
  const [errors, setErrors] = React.useState<FieldErrors>({});
  const [formError, setFormError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  const onGenerate = async (): Promise<void> => {
    const passwordIssue = required(password, 'Current password');
    const local: FieldErrors = passwordIssue !== null ? { password: passwordIssue } : {};
    setErrors(local);
    setFormError(null);
    if (Object.keys(local).length > 0) return;

    setSubmitting(true);
    try {
      const result = await authApi.generateRecoveryCode({ password });
      setCode(result.recoveryCode);
      setPassword('');
      await refreshUser();
      successHaptic();
    } catch (error) {
      errorHaptic();
      const apiError = error instanceof ApiError ? error : null;
      setErrors(mergeErrors(local, apiError?.fields ?? {}));
      setFormError(apiError?.message ?? 'Could not create a recovery code. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const onShare = async (): Promise<void> => {
    if (code === null) return;

    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(code);
        successHaptic();
        notify('Copied', 'The recovery code is on your clipboard.');
        return;
      } catch {
        // Fall through to the share sheet.
      }
    }

    try {
      await Share.share({
        title: 'Hiram recovery code',
        message: `Hiram recovery code: ${code}\nKeep this private. It can reset your password once.`,
      });
    } catch {
      // Closing the share sheet is not an error worth a banner.
    }
  };

  return (
    <Screen
      backdrop="detail"
      header={
        <ScreenHeader
          eyebrow="Account"
          title="Recovery code"
          subtitle="A backup key for a forgotten password."
          left={<BackButton onPress={() => router.back()} />}
        />
      }
      footer={
        <Button label="Done" onPress={() => router.back()} fullWidth variant="secondary" />
      }
    >
      {code !== null ? (
        <Card style={styles.gap} tone="strong">
          <View style={styles.codeHeading}>
            <View style={styles.codeIcon}>
              <KeyRound size={18} color={colors.primary} strokeWidth={1.9} />
            </View>
            <Text style={styles.codeLabel}>Save this code now</Text>
          </View>
          <Text selectable style={styles.code}>
            {code}
          </Text>
          <Button label="Copy or share" onPress={() => void onShare()} variant="soft" fullWidth />
          <Text style={styles.warn}>
            This is the only time Hiram will show the code. Store it somewhere private. It
            replaces any earlier code and can be used once.
          </Text>
        </Card>
      ) : null}

      <Card style={styles.gap} tone="strong">
        <View style={styles.intro}>
          <View style={styles.codeIcon}>
            <KeyRound size={18} color={colors.primary} strokeWidth={1.9} />
          </View>
          <Text style={styles.introText}>
            {user?.hasRecoveryCode
              ? 'A recovery code is already saved. Generating a new one replaces it immediately.'
              : 'No recovery code is saved yet. Create one now so a forgotten password does not lock you out.'}
          </Text>
        </View>

        <Field
          label="Current password"
          value={password}
          onChangeText={setPassword}
          error={errors.password}
          secureTextEntry
          autoCapitalize="none"
          autoComplete="current-password"
          placeholder="Your current password"
          onSubmitEditing={() => void onGenerate()}
        />

        {formError !== null ? (
          <View style={styles.errorRow}>
            <TriangleAlert size={15} color={colors.danger} strokeWidth={2} />
            <Text style={styles.errorText}>{formError}</Text>
          </View>
        ) : null}

        <Button
          label={submitting ? 'Generating…' : code === null ? 'Generate code' : 'Generate a new code'}
          onPress={() => void onGenerate()}
          loading={submitting}
          disabled={submitting}
          fullWidth
        />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  gap: { gap: spacing.md },
  intro: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  introText: {
    flex: 1,
    fontFamily: fonts.regular,
    fontSize: 12.5,
    lineHeight: 19,
    color: colors.textMuted,
  },
  codeHeading: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  codeIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(11, 99, 113, 0.1)',
  },
  codeLabel: { fontFamily: fonts.bold, fontSize: 15, color: colors.text },
  code: {
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
    fontSize: 20,
    letterSpacing: 1.2,
    lineHeight: 30,
    color: colors.primary,
    backgroundColor: 'rgba(255, 255, 255, 0.55)',
    borderRadius: 12,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  warn: {
    fontFamily: fonts.regular,
    fontSize: 11.5,
    lineHeight: 17,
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
});