/**
 * Irreversible account deletion. The server verifies the password and requires
 * the literal word DELETE; foreign keys cascade the whole ledger away.
 */

import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ApiError } from '@/api/client';
import { useAuth } from '@/auth/AuthContext';
import { Button, Card } from '@/components/Button';
import { Field } from '@/components/Field';
import { BackButton, Screen, ScreenHeader } from '@/components/Screen';
import { Text } from '@/components/Text';
import { TriangleAlert } from '@/components/icons';
import { notify } from '@/lib/dialogs';
import { errorHaptic, warningHaptic } from '@/lib/haptics';
import { mergeErrors, required, type FieldErrors } from '@/lib/validation';
import { colors, fonts, spacing } from '@/theme';

export default function DeleteAccountScreen(): React.JSX.Element {
  const router = useRouter();
  const { user, deleteAccount } = useAuth();

  const [password, setPassword] = React.useState('');
  const [confirmation, setConfirmation] = React.useState('');
  const [errors, setErrors] = React.useState<FieldErrors>({});
  const [formError, setFormError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  const onSubmit = async (): Promise<void> => {
    const passwordIssue = required(password, 'Password');
    const confirmationIssue =
      confirmation === 'DELETE' ? null : 'Type DELETE exactly to confirm.';

    const local: FieldErrors = {
      ...(passwordIssue !== null ? { password: passwordIssue } : {}),
      ...(confirmationIssue !== null ? { confirmation: confirmationIssue } : {}),
    };
    setErrors(local);
    setFormError(null);
    if (Object.keys(local).length > 0) return;

    setSubmitting(true);
    try {
      await deleteAccount(password, confirmation);
      warningHaptic();
      notify('Account deleted', 'Your account, people, debts, and payments have been erased.');
      router.replace('/login');
    } catch (error) {
      errorHaptic();
      const apiError = error instanceof ApiError ? error : null;
      setErrors(mergeErrors(local, apiError?.fields ?? {}));
      setFormError(apiError?.message ?? 'Could not delete the account. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Screen
      backdrop="detail"
      header={
        <ScreenHeader
          eyebrow="Danger zone"
          title="Delete account"
          subtitle="Erase this ledger permanently."
          left={<BackButton onPress={() => router.back()} />}
        />
      }
      footer={
        <Button
          label={submitting ? 'Deleting…' : 'Delete account forever'}
          onPress={() => void onSubmit()}
          loading={submitting}
          disabled={submitting}
          variant="danger"
          fullWidth
        />
      }
    >
      <Card style={styles.gap} tone="strong">
        <View style={styles.warningRow}>
          <View style={styles.warningIcon}>
            <TriangleAlert size={20} color={colors.danger} strokeWidth={2} />
          </View>
          <Text style={styles.warningText}>
            This permanently deletes {user?.email ?? 'your account'} and every person, debt,
            payment, and session attached to it. It cannot be undone. Export a CSV first if
            you need a copy.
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
        />
        <Field
          label="Type DELETE to confirm"
          value={confirmation}
          onChangeText={setConfirmation}
          error={errors.confirmation}
          autoCapitalize="characters"
          autoCorrect={false}
          placeholder="DELETE"
          onSubmitEditing={() => void onSubmit()}
        />

        {formError !== null ? (
          <View style={styles.errorRow}>
            <TriangleAlert size={15} color={colors.danger} strokeWidth={2} />
            <Text style={styles.errorText}>{formError}</Text>
          </View>
        ) : null}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  gap: { gap: spacing.md },
  warningRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  warningIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(180, 35, 24, 0.1)',
  },
  warningText: {
    flex: 1,
    fontFamily: fonts.regular,
    fontSize: 12.5,
    lineHeight: 19,
    color: colors.text,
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