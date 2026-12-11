/**
 * Due-date reminders on the web.
 *
 * Browsers cannot schedule a notification while the tab is closed without a
 * service worker, so this is an honest "when you open Hiram" reminder: the
 * first due/overdue check of the day surfaces one grouped browser notification.
 */

import type { Debt } from '@/api/types';
import { formatMoney, todayDateOnly } from './format';

const SHOWN_PREFIX = 'hiram.reminders.shown';

export type ReminderPermission = 'granted' | 'denied' | 'unsupported';

export interface ReminderSyncResult {
  scheduled: number;
  permission: ReminderPermission;
}

function webStorage(): Storage | null {
  if (typeof globalThis === 'undefined') return null;
  return (globalThis as { localStorage?: Storage }).localStorage ?? null;
}

function notificationApi(): typeof Notification | null {
  return (globalThis as { Notification?: typeof Notification }).Notification ?? null;
}

export async function requestReminderPermission(): Promise<boolean> {
  const api = notificationApi();
  if (!api) return false;
  if (api.permission === 'granted') return true;
  if (api.permission === 'denied') return false;

  try {
    return (await api.requestPermission()) === 'granted';
  } catch {
    return false;
  }
}

export async function syncReminders(debts: Debt[], currency: string): Promise<ReminderSyncResult> {
  const api = notificationApi();
  if (!api) return { scheduled: 0, permission: 'unsupported' };
  if (api.permission !== 'granted') {
    return {
      scheduled: 0,
      permission: api.permission === 'denied' ? 'denied' : 'unsupported',
    };
  }

  const today = todayDateOnly();
  const due = debts.filter(
    (debt) => debt.status !== 'settled' && debt.dueDate !== null && debt.dueDate <= today,
  );

  if (due.length === 0) {
    return { scheduled: 0, permission: 'granted' };
  }

  const storage = webStorage();
  const shownKey = `${SHOWN_PREFIX}:${today}`;
  if (storage?.getItem(shownKey) === '1') {
    return { scheduled: due.length, permission: 'granted' };
  }

  const overdue = due.filter((debt) => (debt.dueDate ?? '') < today);
  const title =
    overdue.length > 0
      ? `${overdue.length} overdue payment${overdue.length === 1 ? '' : 's'}`
      : `${due.length} payment${due.length === 1 ? '' : 's'} due today`;

  const lines = due.slice(0, 3).map(
    (debt) => `${debt.debtorName ?? 'Someone'}: ${formatMoney(debt.balance, currency)}`,
  );
  if (due.length > 3) lines.push(`+${due.length - 3} more`);

  try {
    new api(title, { body: lines.join('\n'), tag: 'hiram-due-dates' });
    storage?.setItem(shownKey, '1');
  } catch {
    return { scheduled: 0, permission: 'granted' };
  }

  return { scheduled: due.length, permission: 'granted' };
}

export async function cancelReminders(): Promise<void> {
  // Browser notifications are already delivered; there is no schedule to clear.
  // The per-day marker is kept so signing back in does not repeat today's nudge.
}
