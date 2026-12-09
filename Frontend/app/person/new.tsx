/**
 * Add a person. Minimal surface: name (required), phone and note (optional).
 * The backend enforces uniqueness loosely, so duplicates are allowed by design.
 */

import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ApiError } from '@/api/client';
import { Button, Card } from '@/components/Button';
import { ErrorBanner } from '@/components/Feedback';
import { Field } from '@/components/Field';
import { BackButton, Screen, ScreenHeader } from '@/components/Screen';
import { Text } from '@/components/Text';
import { UserPlus } from '@/components/icons';
import { useCreateDebtor } from '@/api/queries';
import { errorHaptic } from '@/lib/haptics';
import { maxLength, mergeErrors, phone as validatePhone, required, type FieldErrors } from '@/lib/validation';
import { colors, fonts, radii, spacing } from '@/theme';

export default function NewPersonScreen(): React.JSX.Element {
  const router = useRouter();
  const params = useLocalSearchParams<{ forDebt?: string }>();
  const createDebtor = useCreateDebtor();

  const [name, setName] = React.useState('');
  const [phoneValue, setPhone] = React.useState('');
  const [note, setNote] = React.useState('');
  const [errors, setErrors] = React.useState<FieldErrors>({});

  const onSubmit = async (): Promise<void> => {
    const local: FieldErrors = {};
    const nameIssue = required(name, 'Name', 2) ?? maxLength(name, 80, 'Name');
    if (nameIssue) local.name = nameIssue;
    const phoneIssue = validatePhone(phoneValue);
    if (phoneIssue) local.phone = phoneIssue;
    const noteIssue = maxLength(note, 500, 'Note');
    if (noteIssue) local.note = noteIssue;

    setErrors(local);
    if (Object.keys(local).length > 0) return;

    try {
      const created = await createDebtor.mutateAsync({
        name: name.trim(),
        phone: phoneValue.trim() === '' ? null : phoneValue.trim(),
        note: note.trim() === '' ? null : note.trim(),
      });
      if (params.forDebt === '1') {
        router.back();
      } else {
        router.replace(`/person/${created.id}`);
      }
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
          eyebrow="New contact"
          title="Add a person"
          subtitle="Someone you lend money to."
          left={<BackButton onPress={() => router.back()} />}
        />
      }
      footer={
        <Button
          label={createDebtor.isPending ? 'Saving…' : 'Save person'}
          onPress={() => void onSubmit()}
          loading={createDebtor.isPending}
          disabled={createDebtor.isPending}
          fullWidth
        />
      }
    >
      <Card style={styles.gap} tone="strong">
        <ErrorBanner
          error={createDebtor.error}
          title="Could not save this person"
          onDismiss={() => createDebtor.reset()}
        />
        <View style={styles.heading}>
          <View style={styles.headingIcon}>
            <UserPlus size={18} color={colors.primary} strokeWidth={1.9} />
          </View>
          <View style={styles.headingText}>
            <Text style={styles.headingTitle}>Person details</Text>
            <Text style={styles.headingSubtitle}>Only the name is required.</Text>
          </View>
        </View>
        <Field
          label="Name"
          value={name}
          onChangeText={setName}
          error={errors.name ?? null}
          autoCapitalize="words"
          placeholder="Full name"
        />
        <Field
          label="Phone"
          value={phoneValue}
          onChangeText={setPhone}
          error={errors.phone ?? null}
          keyboardType="phone-pad"
          placeholder="Optional"
          hint={params.forDebt === '1' ? 'They will be attached to your new debt.' : null}
        />
        <Field label="Note" value={note} onChangeText={setNote} error={errors.note ?? null} multiline placeholder="Optional" />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  gap: { gap: spacing.md },
  heading: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.xs },
  headingIcon: {
    width: 38,
    height: 38,
    borderRadius: radii.pill,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headingText: { flex: 1, gap: 1 },
  headingTitle: { fontFamily: fonts.bold, fontSize: 15, color: colors.text },
  headingSubtitle: { fontFamily: fonts.regular, fontSize: 12, color: colors.textMuted },
});
