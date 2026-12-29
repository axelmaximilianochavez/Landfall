// Web has no database (see db/client.web.ts), so there is nothing to sync.
import type { SyncStatus } from './status';

export { describeSync, isFirstSync, type SyncStatus } from './status';

export async function requestSync(): Promise<SyncStatus> {
  return { state: 'signed-out' };
}

export function useSync(_enabled: boolean): void {}

export function useSyncStatus(): SyncStatus {
  return { state: 'signed-out' };
}
