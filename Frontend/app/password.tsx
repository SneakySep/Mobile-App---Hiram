/**
 * Change password. The server requires the current password and revokes every
 * other session while keeping this device signed in.
 */

import React from 'react';
import { StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { ApiError } from '@/api/client';
import { Button, Card } from '@/components/Button';
import { ErrorBanner } from '@/components/Feedback';
import { Field } from '@/components/Field';
import { BackButton, Screen, ScreenHeader } from '@/components/Screen';
import { useUpdateProfile } from '@/api/queries';
import { notify } from '@/lib/dialogs';
import { errorHaptic, successHaptic } from '@/lib/haptics';
import {
  mergeErrors,
  password as validatePassword,
  required,
  type FieldErrors,
} from '@/lib/validation';
import { spacing } from '@/theme';

export default function ChangePasswordScreen(): React.JSX.Element {
  const router = useRouter();
  const updateProfile = useUpdateProfile();

  const [current, setCurrent] = React.useState('');
  const [next, setNext] = React.useState('');
  const [confirm, setConfirm] = React.useState('');
  const [errors, setErrors] = React.useState<FieldErrors>({});

  const onSubmit = async (): Promise<void> => {
    const local: FieldErrors = {};

    const currentIssue = required(current, 'Current password');
    if (currentIssue) local.currentPassword = currentIssue;

    const nextIssue = validatePassword(next, 8);
    if (nextIssue) local.password = nextIssue;

    if (confirm === '') {
      local.confirmPassword = 'Confirm your new password.';
    } else if (next !== confirm) {
      local.confirmPassword = 'Passwords do not match.';
    }

    if (next !== '' && current !== '' && next === current) {
      local.password = 'Choose a password that is different from the current one.';
    }

    setErrors(local);
    if (Object.keys(local).length > 0) return;

    try {
      await updateProfile.mutateAsync({ password: next, currentPassword: current });
      successHaptic();
      notify('Password updated', 'Other devices have been signed out.');
      router.back();
    } catch (err) {
      errorHaptic();
      if (err instanceof ApiError) setErrors(mergeErrors(local, err.fields));
    }
  };

  return (
    <Screen
      backdrop="detail"
      header={
        <ScreenHeader
          eyebrow="Account"
          title="Change password"
          subtitle="Keep your ledger private."
          left={<BackButton onPress={() => router.back()} />}
        />
      }
      footer={
        <Button
          label={updateProfile.isPending ? 'Saving…' : 'Update password'}
          onPress={() => void onSubmit()}
          loading={updateProfile.isPending}
          disabled={updateProfile.isPending}
          fullWidth
        />
      }
    >
      <Card style={styles.gap} tone="strong">
        <ErrorBanner
          error={updateProfile.error}
          title="Could not update your password"
          onDismiss={() => updateProfile.reset()}
        />
        <Field
          label="Current password"
          value={current}
          onChangeText={setCurrent}
          error={errors.currentPassword ?? null}
          secureTextEntry
          placeholder="Your current password"
          textContentType="password"
        />
        <Field
          label="New password"
          value={next}
          onChangeText={setNext}
          error={errors.password ?? null}
          secureTextEntry
          placeholder="At least 8 characters"
          hint="Use at least 8 characters."
          textContentType="newPassword"
        />
        <Field
          label="Confirm new password"
          value={confirm}
          onChangeText={setConfirm}
          error={errors.confirmPassword ?? null}
          secureTextEntry
          placeholder="Repeat the new password"
          textContentType="newPassword"
        />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  gap: { gap: spacing.md },
});
