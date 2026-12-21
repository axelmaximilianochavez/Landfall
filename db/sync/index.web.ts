// Web has no database (see db/client.web.ts), so there is nothing to sync.
import type { SyncStatus } from './status';

export { describeSync, type SyncStatus } from './status';

export function requestSync(): void {}

export function useSync(_enabled: boolean): void {}

export function useSyncStatus(): SyncStatus {
  return { state: 'signed-out' };
}
