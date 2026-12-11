/**
 * Due-date reminders on native devices.
 *
 * Everything is local: one OS notification at 09:00 on each open debt's due
 * date. Re-scheduling always clears the previous set first, so editing a due
 * date or settling a debt removes its stale reminder.
 */

import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import type { Debt } from '@/api/types';
import { formatMoney } from './format';

const CHANNEL_ID = 'due-dates';

/** Mirror of Notifications.IosAuthorizationStatus, kept local for lint. */
const IOS_AUTHORIZED = 2;
const IOS_PROVISIONAL = 3;
const IOS_EPHEMERAL = 4;

export type ReminderPermission = 'granted' | 'denied' | 'unsupported';

export interface ReminderSyncResult {
  scheduled: number;
  permission: ReminderPermission;
}

function allowed(status: Notifications.NotificationPermissionsStatus): boolean {
  return (
    status.granted ||
    status.ios?.status === IOS_AUTHORIZED ||
    status.ios?.status === IOS_PROVISIONAL ||
    status.ios?.status === IOS_EPHEMERAL
  );
}

async function ensureChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: 'Due-date reminders',
    // AndroidImportance.DEFAULT. Kept numeric so the lint namespace check
    // does not have to resolve expo-notifications' re-exported enums.
    importance: 5,
  });
}

export async function requestReminderPermission(): Promise<boolean> {
  await ensureChannel();

  const current = await Notifications.getPermissionsAsync();
  if (allowed(current)) return true;
  if (!current.canAskAgain) return false;

  const next = await Notifications.requestPermissionsAsync({
    ios: { allowAlert: true, allowBadge: false, allowSound: false },
  });
  return allowed(next);
}

export async function syncReminders(debts: Debt[], currency: string): Promise<ReminderSyncResult> {
  const permission = await Notifications.getPermissionsAsync();
  if (!allowed(permission)) {
    return {
      scheduled: 0,
      permission: permission.status === 'denied' ? 'denied' : 'unsupported',
    };
  }

  await ensureChannel();
  await Notifications.cancelAllScheduledNotificationsAsync();

  const now = Date.now();
  let scheduled = 0;

  for (const debt of debts) {
    if (debt.status === 'settled' || debt.dueDate === null) continue;

    const parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(debt.dueDate);
    if (!parts) continue;

    const due = new Date(Number(parts[1]), Number(parts[2]) - 1, Number(parts[3]), 9, 0, 0);
    if (Number.isNaN(due.getTime()) || due.getTime() <= now) continue;

    await Notifications.scheduleNotificationAsync({
      identifier: `hiram-debt-${debt.id}`,
      content: {
        title: `Payment due today: ${debt.debtorName ?? 'Someone'}`,
        body: `${formatMoney(debt.balance, currency)}${debt.note ? ` · ${debt.note}` : ''}`,
        data: { url: `/debt/${debt.id}` },
        sound: false,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: due,
        channelId: CHANNEL_ID,
      },
    });
    scheduled += 1;
  }

  return { scheduled, permission: 'granted' };
}

export async function cancelReminders(): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync();
}
