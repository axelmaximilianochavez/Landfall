export type NewSettlementInput = {
  tripId: string;
  fromPersonId: string;
  toPersonId: string;
  amountMinor: number;
  currency: string;
};

const unavailable = () => {
  throw new Error('The database is unavailable on web. Run on iOS or Android.');
};

export function recordSettlement(_input: NewSettlementInput): string {
  return unavailable();
}

export function deleteSettlement(_settlementId: string): void {
  unavailable();
}
