import { api } from './client';
import type { SyncSnapshot } from './types';

/**
 * Full snapshot used by the exports. The API also supports `?since=` deltas,
 * but an export always needs the complete ledger.
 */
export const syncApi = {
  snapshot: () => api.get<SyncSnapshot>('/sync'),
};
