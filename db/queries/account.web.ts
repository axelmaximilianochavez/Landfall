export type CurrencyTotals = {
  currency: string;
  paidMinor: number;
  shareMinor: number;
  netMinor: number;
};

export type AccountSummary = {
  tripCount: number;
  upcomingCount: number;
  money: CurrencyTotals[];
};

/** No database on web (see db/client.web.ts), so there is nothing to total. */
export function useAccountSummary(_today: string): { summary: AccountSummary | undefined; error?: Error } {
  return { summary: { tripCount: 0, upcomingCount: 0, money: [] } };
}

export function renameSelf(_name: string): void {}

export function setSelfPhoto(_photo: string | null): void {}
