/**
 * Shared builders for the API shapes used in tests. Defaults describe a
 * plausible partial debt; override only what a test cares about.
 */

import type { Debt, Debtor, Payment, SyncSnapshot, User } from '@/api/types';

export function makeDebtor(overrides: Partial<Debtor> = {}): Debtor {
  return {
    id: 1,
    name: 'Marco Reyes',
    phone: '0917 555 1234',
    note: null,
    debtCount: null,
    deletedDebtCount: null,
    totalAmount: null,
    outstandingAmount: null,
    overdueCount: null,
    deletedAt: null,
    createdAt: '2026-10-22 13:11:02',
    updatedAt: '2026-10-22 13:11:02',
    ...overrides,
  };
}

export function makeDebt(overrides: Partial<Debt> = {}): Debt {
  return {
    id: 1,
    debtorId: 1,
    debtorName: 'Marco Reyes',
    debtorPhone: '0917 555 1234',
    amount: '4500.00',
    paidAmount: '1500.00',
    balance: '3000.00',
    dueDate: '2026-11-01',
    isOverdue: false,
    note: 'Sulong sa tindahan',
    status: 'partial',
    settledAt: null,
    deletedAt: null,
    createdAt: '2026-10-22 13:11:02',
    updatedAt: '2026-10-22 13:11:02',
    ...overrides,
  };
}

export function makePayment(overrides: Partial<Payment> = {}): Payment {
  return {
    id: 1,
    debtId: 1,
    amount: '1500.00',
    method: 'gcash',
    paidAt: '2026-10-13 13:11:02',
    note: null,
    deletedAt: null,
    createdAt: '2026-10-13 13:11:02',
    updatedAt: '2026-10-13 13:11:02',
    ...overrides,
  };
}

export function makeUser(overrides: Partial<User> = {}): User {
  return {
    id: 1,
    name: 'Hiram',
    email: 'demo@hiram.app',
    currency: 'PHP',
    hasRecoveryCode: false,
    createdAt: '2026-10-01 09:00:00',
    ...overrides,
  };
}

export function makeSnapshot(overrides: Partial<SyncSnapshot> = {}): SyncSnapshot {
  return {
    serverTime: '2026-10-23T09:00:00+08:00',
    debtors: [makeDebtor()],
    debts: [makeDebt()],
    payments: [makePayment()],
    ...overrides,
  };
}
