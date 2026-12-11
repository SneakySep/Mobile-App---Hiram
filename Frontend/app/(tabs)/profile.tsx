/**
 * Profile & settings. Edits name/currency through PUT /auth/profile, then
 * refreshes the session user so the currency everywhere updates. Technical
 * connection details live behind "Developer info" instead of on the main page.
 */

import React from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { Button, Card } from '@/components/Button';
import { Segmented } from '@/components/Choice';
import { ErrorBanner, InlineError } from '@/components/Feedback';
import { Field } from '@/components/Field';
import { HeroSheen } from '@/components/Glass';
import { Section } from '@/components/Section';
import { Screen, ScreenHeader } from '@/components/Screen';
import { StatsTilesSkeleton } from '@/components/Skeleton';
import { StatTile } from '@/components/Stats';
import { Text } from '@/components/Text';
import {
  BadgeCheck,
  ChevronDown,
  ChevronRight,
  CircleUserRound,
  ExternalLink,
  Heart,
  Lock,
  LogOut,
  Server,
  ShieldCheck,
  Trash,
  WalletCards,
} from '@/components/icons';
import { ApiError, getApiBaseUrl } from '@/api/client';
import { useStats, useUpdateProfile } from '@/api/queries';
import { useAuth } from '@/auth/AuthContext';
import { confirmAction } from '@/lib/dialogs';
import { errorHaptic, successHaptic, tapHaptic } from '@/lib/haptics';
import { currency as validateCurrency, maxLength, mergeErrors, required, type FieldErrors } from '@/lib/validation';
import { formatMoney } from '@/lib/format';
import { colors, fonts, gradients, radii, shadows, spacing } from '@/theme';

const SUGGESTED_CURRENCIES = ['PHP', 'USD', 'EUR', 'JPY'];
const CURRENCY_OPTIONS = SUGGESTED_CURRENCIES.map((code) => ({ value: code, label: code }));
type IconComponent = React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;

export default function ProfileScreen(): React.JSX.Element {
  const router = useRouter();
  const { user, currency, signOut, refreshUser } = useAuth();
  const stats = useStats();
  const updateProfile = useUpdateProfile();

  // Draft overrides: null means "not edited", so the fields always mirror the
  // server user until the visitor touches them (no state-sync effect needed).
  const [nameDraft, setNameDraft] = React.useState<string | null>(null);
  const [currencyDraft, setCurrencyDraft] = React.useState<string | null>(null);
  const [errors, setErrors] = React.useState<FieldErrors>({});
  const [developerOpen, setDeveloperOpen] = React.useState(false);

  const name = nameDraft ?? user?.name ?? '';
  const currencyValue = currencyDraft ?? user?.currency ?? 'PHP';
  const setName = (value: string): void => setNameDraft(value);
  const setCurrencyValue = (value: string): void => setCurrencyDraft(value);

  const dirty = nameDraft !== null || currencyDraft !== null;

  const onSave = async (): Promise<void> => {
    const nameIssue = required(name, 'Name', 2) ?? maxLength(name, 80, 'Name');
    const trimmedCurrency = currencyValue.trim().toUpperCase();
    const currencyIssue = validateCurrency(currencyValue);

    const local: FieldErrors = {
      ...(nameIssue !== null ? { name: nameIssue } : {}),
      ...(currencyIssue !== null ? { currency: currencyIssue } : {}),
    };
    setErrors(local);
    if (Object.keys(local).length > 0) return;

    try {
      await updateProfile.mutateAsync({ name: name.trim(), currency: trimmedCurrency });
      await refreshUser();
      setNameDraft(null);
      setCurrencyDraft(null);
      setErrors({});
      successHaptic();
    } catch (err) {
      errorHaptic();
      if (err instanceof ApiError) setErrors(mergeErrors(local, err.fields));
    }
  };

  const onSignOut = async (): Promise<void> => {
    const confirmed = await confirmAction({
      title: 'Sign out',
      message: 'You will need to log in again to see your debts.',
      confirmLabel: 'Sign out',
      destructive: true,
    });

    if (confirmed) {
      await signOut();
    }
  };

  const summary = stats.data;
  const apiBase = getApiBaseUrl();
  const healthUrl = healthUrlFor(apiBase);
  const initials = initialsFor(user?.name);
  const selectedCurrency = SUGGESTED_CURRENCIES.includes(currencyValue.trim().toUpperCase())
    ? currencyValue.trim().toUpperCase()
    : '';

  return (
    <Screen
      hasTabBar
      header={
        <ScreenHeader
          eyebrow="Account"
          title="Profile"
          subtitle={user?.email ?? null}
        />
      }
    >
      <View style={styles.identityShadow}>
        <LinearGradient
          colors={gradients.hero}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.identityCard}
        >
          <HeroSheen />
          <View style={styles.identityOrb} />
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initials}</Text>
          </View>
          <View style={styles.identityText}>
            <Text style={styles.identityName} numberOfLines={1}>
              {user?.name ?? 'Your account'}
            </Text>
            <View style={styles.signedInRow}>
              <BadgeCheck size={14} color={colors.auroraMint} strokeWidth={2.1} />
              <Text style={styles.identityDetail}>Signed in on this device</Text>
            </View>
          </View>
          <View style={styles.privatePill}>
            <ShieldCheck size={13} color="rgba(255, 255, 255, 0.84)" strokeWidth={2} />
            <Text style={styles.privateText}>Private</Text>
          </View>
        </LinearGradient>
      </View>

      <Card style={styles.gap}>
        <View style={styles.cardHeading}>
          <View style={styles.cardIcon}>
            <CircleUserRound size={18} color={colors.primary} strokeWidth={1.9} />
          </View>
          <View style={styles.cardHeadingText}>
            <Text style={styles.cardTitle}>Your details</Text>
            <Text style={styles.cardSubtitle}>Shown across your ledger and exports.</Text>
          </View>
        </View>
        <ErrorBanner
          error={updateProfile.error}
          title="Could not save your profile"
          onDismiss={() => updateProfile.reset()}
        />
        <Field
          label="Your name"
          value={name}
          onChangeText={setName}
          error={errors.name ?? null}
          autoCapitalize="words"
          placeholder="Your name"
        />
        <Field
          label="Display currency"
          value={currencyValue}
          onChangeText={setCurrencyValue}
          error={errors.currency ?? null}
          hint="3-letter code, e.g. PHP."
          autoCapitalize="characters"
          maxLength={3}
          placeholder="PHP"
        />
        <Segmented
          options={CURRENCY_OPTIONS}
          value={selectedCurrency}
          onChange={setCurrencyValue}
        />
        <Button
          label={updateProfile.isPending ? 'Saving…' : 'Save changes'}
          onPress={() => void onSave()}
          disabled={!dirty || updateProfile.isPending}
          loading={updateProfile.isPending}
          fullWidth
        />
      </Card>

      <Section title="At a glance">
        {stats.error ? (
          <InlineError
            title="Could not load your totals"
            error={stats.error}
            onRetry={() => void stats.refetch()}
          />
        ) : stats.isLoading && !summary ? (
          <StatsTilesSkeleton count={4} />
        ) : (
          <>
            <View style={styles.tileRow}>
              <StatTile label="Total lent" value={formatMoney(summary?.totalLent ?? '0.00', currency)} />
              <StatTile
                label="Outstanding"
                value={formatMoney(summary?.totalOutstanding ?? '0.00', currency)}
                tone="danger"
              />
            </View>
            <View style={styles.tileRow}>
              <StatTile
                label="People"
                value={String(summary?.debtorCount ?? 0)}
                icon={<Heart size={15} color={colors.accent} strokeWidth={2} />}
              />
              <StatTile
                label="Debts"
                value={String(summary?.debtCount ?? 0)}
                icon={<WalletCards size={15} color={colors.primary} strokeWidth={2} />}
              />
            </View>
          </>
        )}
      </Section>

      <Section title="Account">
        <Card padded={false} tone="strong">
          <SettingsRow
            icon={Lock}
            label="Change password"
            detail="Update the password used to sign in."
            trailing={<ChevronRight size={18} color={colors.textMuted} strokeWidth={2} />}
            onPress={() => router.push('/password')}
          />
          <View style={styles.separator} />
          <SettingsRow
            icon={Trash}
            label="Recently deleted"
            detail="Restore people or debts you removed."
            trailing={<ChevronRight size={18} color={colors.textMuted} strokeWidth={2} />}
            onPress={() => router.push('/trash')}
          />
          <View style={styles.separator} />
          <SettingsRow
            icon={ShieldCheck}
            label="Private ledger"
            detail="Your data stays on your own server."
          />
          <View style={styles.separator} />
          <SettingsRow
            icon={LogOut}
            label="Sign out"
            detail="Clear the saved session on this device."
            danger
            onPress={() => void onSignOut()}
          />
        </Card>
      </Section>

      <Section title="Developer info">
        <Card padded={false} tone="strong">
          <SettingsRow
            icon={Server}
            label="API connection"
            detail={developerOpen ? apiBase : 'Hidden — tap to reveal'}
            trailing={
              <ChevronDown
                size={18}
                color={colors.textMuted}
                strokeWidth={2}
                style={developerOpen ? styles.chevronOpen : undefined}
              />
            }
            onPress={() => setDeveloperOpen((value) => !value)}
          />
          {developerOpen ? (
            <>
              <View style={styles.separator} />
              <Pressable
                accessibilityRole="link"
                onPress={() => {
                  tapHaptic();
                  void Linking.openURL(healthUrl);
                }}
                style={({ pressed }) => [styles.healthRow, pressed ? styles.healthPressed : null]}
              >
                <Text style={styles.healthText}>Open server health check</Text>
                <ExternalLink size={15} color={colors.primary} strokeWidth={2} />
              </Pressable>
              <View style={styles.separator} />
              <View style={styles.versionRow}>
                <Text style={styles.versionLabel}>Hiram</Text>
                <Text style={styles.versionText}>Version 1.0.0</Text>
              </View>
            </>
          ) : null}
        </Card>
      </Section>
    </Screen>
  );
}

function SettingsRow({
  icon: Icon,
  label,
  detail,
  danger = false,
  trailing,
  onPress,
}: {
  icon: IconComponent;
  label: string;
  detail: string;
  danger?: boolean;
  trailing?: React.ReactNode;
  onPress?: () => void;
}): React.JSX.Element {
  const content = (
    <>
      <View style={[styles.settingsIcon, danger ? styles.settingsIconDanger : null]}>
        <Icon size={18} color={danger ? colors.danger : colors.primary} strokeWidth={1.9} />
      </View>
      <View style={styles.settingsText}>
        <Text style={[styles.settingsLabel, danger ? styles.settingsLabelDanger : null]}>{label}</Text>
        <Text style={styles.settingsDetail}>{detail}</Text>
      </View>
      {trailing ?? null}
    </>
  );

  if (onPress === undefined) {
    return <View style={styles.settingsRow}>{content}</View>;
  }

  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        tapHaptic();
        onPress();
      }}
      style={({ pressed }) => [styles.settingsRow, pressed ? styles.settingsRowPressed : null]}
    >
      {content}
    </Pressable>
  );
}

/** A web build can use a relative /api URL, so resolve it for Linking. */
function healthUrlFor(base: string): string {
  const trimmed = base.replace(/\/+$/, '');
  if (/^https?:\/\//i.test(trimmed)) return `${trimmed}/health`;
  const origin = (globalThis as { location?: { origin?: string } }).location?.origin ?? '';
  if (origin === '') return `${trimmed}/health`;
  return `${origin}${trimmed.startsWith('/') ? '' : '/'}${trimmed}/health`;
}

function initialsFor(name: string | null | undefined): string {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return (parts[0] ?? '?').slice(0, 2).toUpperCase();
  return ((parts[0] ?? '')[0] + (parts[parts.length - 1] ?? '')[0]).toUpperCase();
}

const styles = StyleSheet.create({
  gap: { gap: spacing.md },
  identityShadow: {
    borderRadius: radii.xl,
    ...shadows.floating,
  },
  identityCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radii.xl,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.22)',
    overflow: 'hidden',
  },
  identityOrb: {
    position: 'absolute',
    width: 190,
    height: 190,
    borderRadius: 95,
    borderWidth: 1,
    borderColor: 'rgba(111, 227, 193, 0.2)',
    backgroundColor: 'rgba(111, 227, 193, 0.06)',
    top: -108,
    right: -56,
  },
  avatar: {
    width: 58,
    height: 58,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontFamily: fonts.displayBold, fontSize: 21, color: colors.primaryText, letterSpacing: 0.2 },
  identityText: { flex: 1, gap: 4 },
  identityName: {
    fontFamily: fonts.displayBold,
    fontSize: 21,
    lineHeight: 26,
    color: colors.primaryText,
    letterSpacing: -0.4,
  },
  signedInRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  identityDetail: { fontFamily: fonts.regular, fontSize: 12, color: 'rgba(255, 255, 255, 0.7)' },
  privatePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
  },
  privateText: { fontFamily: fonts.bold, fontSize: 10, color: 'rgba(255, 255, 255, 0.84)' },
  cardHeading: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  cardIcon: {
    width: 36,
    height: 36,
    borderRadius: radii.pill,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardHeadingText: { flex: 1, gap: 1 },
  cardTitle: { fontFamily: fonts.bold, fontSize: 15, color: colors.text },
  cardSubtitle: { fontFamily: fonts.regular, fontSize: 12, color: colors.textMuted },
  tileRow: { flexDirection: 'row', gap: spacing.md, flexWrap: 'wrap' },
  settingsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
  },
  settingsRowPressed: { backgroundColor: 'rgba(255, 255, 255, 0.35)' },
  settingsIcon: {
    width: 40,
    height: 40,
    borderRadius: radii.pill,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  settingsIconDanger: { backgroundColor: colors.dangerSoft },
  settingsText: { flex: 1, gap: 2 },
  settingsLabel: { fontFamily: fonts.bold, fontSize: 14, color: colors.text },
  settingsLabelDanger: { color: colors.danger },
  settingsDetail: { fontFamily: fonts.regular, fontSize: 12, color: colors.textMuted, lineHeight: 17 },
  separator: { height: 1, backgroundColor: colors.hairline, marginLeft: 72 },
  chevronOpen: { transform: [{ rotate: '180deg' }] },
  healthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    marginLeft: 72,
  },
  healthPressed: { opacity: 0.65 },
  healthText: { fontFamily: fonts.bold, fontSize: 13, color: colors.primary },
  versionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    marginLeft: 72,
  },
  versionLabel: { fontFamily: fonts.regular, fontSize: 12.5, color: colors.textMuted },
  versionText: { fontFamily: fonts.regular, fontSize: 12.5, color: colors.textFaint },
});
