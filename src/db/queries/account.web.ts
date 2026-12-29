export type { AccountSummary, CurrencyTotals } from './account';

type Native = typeof import('./account');

const NOTHING = { summary: { tripCount: 0, upcomingCount: 0, money: [] } };

/** No database on web (see db/client.web.ts), so there is nothing to total. */
export const useAccountSummary: Native['useAccountSummary'] = () => NOTHING;

// The profile is saved on its own (lib/profile.ts). Here there are no events to update with it.
export const renameSelf: Native['renameSelf'] = () => {};
export const setSelfPhoto: Native['setSelfPhoto'] = () => {};
