import { api } from './client';
import type { Debt, Debtor } from './types';

export interface TrashSnapshot {
  debtors: Debtor[];
  debts: Debt[];
}

export interface RestoreDebtorResult {
  id: number;
  restored: boolean;
  debtsRestored: number;
}

export interface RestoreDebtResult {
  id: number;
  restored: boolean;
}

export const trashApi = {
  list: () => api.get<TrashSnapshot>('/trash'),
  restoreDebtor: (id: number) => api.post<RestoreDebtorResult>(`/trash/debtors/${id}/restore`),
  restoreDebt: (id: number) => api.post<RestoreDebtResult>(`/trash/debts/${id}/restore`),
};
