/**
 * Re-schedules local due-date reminders whenever the ledger changes.
 * Mounted once by the tab layout so every signed-in screen benefits.
 */

import React from 'react';
import { useDebts } from '@/api/queries';
import { useAuth } from '@/auth/AuthContext';
import { getReminderPreference } from './preferences';
import { syncReminders } from './reminders';

const RECHECK_MS = 60 * 60 * 1000;

export function useDueDateReminders(): void {
  const { status, currency } = useAuth();
  const ledger = useDebts({ sort: 'due_soon' }, { enabled: status === 'signedIn' });

  const signature = React.useMemo(
    () =>
      (ledger.data ?? [])
        .map((debt) => `${debt.id}:${debt.updatedAt}:${debt.balance}:${debt.status}:${debt.dueDate}`)
        .join('|'),
    [ledger.data],
  );

  const scheduledSignature = React.useRef<string | null>(null);

  React.useEffect(() => {
    const debts = ledger.data;
    if (status !== 'signedIn' || !debts) return;

    let cancelled = false;

    const run = async (force: boolean): Promise<void> => {
      if (cancelled) return;

      const enabled = await getReminderPreference();
      if (!enabled || cancelled) return;
      if (!force && scheduledSignature.current === signature) return;

      try {
        await syncReminders(debts, currency);
        if (!cancelled) scheduledSignature.current = signature;
      } catch {
        // Reminders are a convenience; a refused permission or OS error must
        // never interfere with opening the ledger.
      }
    };

    void run(false);
    const timer = setInterval(() => void run(true), RECHECK_MS);

    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [status, currency, ledger.data, signature]);
}
