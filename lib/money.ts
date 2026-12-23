import type { Label, T } from './i18n';
import { light } from './palette';

/**
 * Money is stored in MINOR UNITS as integers (db/schema/expenses.ts):
 * 1234 = ¥1234 = $12.34. Never floats — you cannot settle up a trip with
 * rounding drift in the balances.
 */

/** Currencies with no minor unit, where 1234 means 1234 and not 12.34. */
const ZERO_DECIMAL = new Set(['JPY', 'KRW', 'VND', 'CLP', 'ISK', 'HUF', 'TWD', 'UGX']);

const SYMBOLS: Record<string, string> = {
  JPY: '¥',
  KRW: '₩',
  USD: '$',
  EUR: '€',
  GBP: '£',
  AUD: 'A$',
  CAD: 'C$',
  CHF: 'CHF',
  CNY: '¥',
  THB: '฿',
  SGD: 'S$',
  MXN: 'MX$',
  BRL: 'R$',
  INR: '₹',
  HKD: 'HK$',
  NZD: 'NZ$',
  TWD: 'NT$',
  VND: '₫',
  PHP: '₱',
};

/**
 * Currencies you can log an expense in. The first 30 are the ones Frankfurter
 * has (lib/fx.ts); the rest come from the backup source.
 */
export const CURRENCIES: { code: string; name: Label }[] = [
  { code: 'AUD', name: 'Australian dollar' },
  { code: 'BRL', name: 'Brazilian real' },
  { code: 'CAD', name: 'Canadian dollar' },
  { code: 'CHF', name: 'Swiss franc' },
  { code: 'CNY', name: 'Chinese yuan' },
  { code: 'CZK', name: 'Czech koruna' },
  { code: 'DKK', name: 'Danish krone' },
  { code: 'EUR', name: 'Euro' },
  { code: 'GBP', name: 'British pound' },
  { code: 'HKD', name: 'Hong Kong dollar' },
  { code: 'HUF', name: 'Hungarian forint' },
  { code: 'IDR', name: 'Indonesian rupiah' },
  { code: 'ILS', name: 'Israeli shekel' },
  { code: 'INR', name: 'Indian rupee' },
  { code: 'ISK', name: 'Icelandic króna' },
  { code: 'JPY', name: 'Japanese yen' },
  { code: 'KRW', name: 'South Korean won' },
  { code: 'MXN', name: 'Mexican peso' },
  { code: 'MYR', name: 'Malaysian ringgit' },
  { code: 'NOK', name: 'Norwegian krone' },
  { code: 'NZD', name: 'New Zealand dollar' },
  { code: 'PHP', name: 'Philippine peso' },
  { code: 'PLN', name: 'Polish złoty' },
  { code: 'RON', name: 'Romanian leu' },
  { code: 'SEK', name: 'Swedish krona' },
  { code: 'SGD', name: 'Singapore dollar' },
  { code: 'THB', name: 'Thai baht' },
  { code: 'TRY', name: 'Turkish lira' },
  { code: 'USD', name: 'US dollar' },
  { code: 'ZAR', name: 'South African rand' },
  { code: 'AED', name: 'UAE dirham' },
  { code: 'ARS', name: 'Argentine peso' },
  { code: 'CLP', name: 'Chilean peso' },
  { code: 'COP', name: 'Colombian peso' },
  { code: 'EGP', name: 'Egyptian pound' },
  { code: 'MAD', name: 'Moroccan dirham' },
  { code: 'PEN', name: 'Peruvian sol' },
  { code: 'TWD', name: 'Taiwan dollar' },
  { code: 'VND', name: 'Vietnamese dong' },
];

/** For new trips, until you pick your own in Settings. */
export const DEFAULT_CURRENCY = 'JPY';

export function currencyName(t: T, code: string): string {
  const name = CURRENCIES.find((c) => c.code === code.toUpperCase())?.name;
  return name ? t(name) : code.toUpperCase();
}

export function currencySymbol(code: string): string {
  return SYMBOLS[code.toUpperCase()] ?? code.toUpperCase();
}

export function decimalsFor(code: string): 0 | 2 {
  return ZERO_DECIMAL.has(code.toUpperCase()) ? 0 : 2;
}

/** '¥1,480' or '$12.34', from an integer minor amount. */
export function formatMoney(amountMinor: number, code: string): string {
  const decimals = decimalsFor(code);
  const negative = amountMinor < 0;
  const abs = Math.abs(amountMinor);
  const whole = decimals === 0 ? abs : Math.floor(abs / 100);
  const cents = decimals === 0 ? '' : `.${String(abs % 100).padStart(2, '0')}`;
  const grouped = whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${negative ? '-' : ''}${currencySymbol(code)}${grouped}${cents}`;
}

/** Rate of an expense saved offline, before a rate could be fetched. */
export const RATE_PENDING = 0;

/** The rate fields every expense carries. */
export type Rated = {
  currency: string;
  /** 1 whole unit of `currency` in the base currency, × 1e6. 0 = pending. */
  rateToBaseMicros: number;
};

export function isRatePending(expense: Rated): boolean {
  return expense.rateToBaseMicros === RATE_PENDING;
}

/** 174.42 -> 174_420_000. Keeps 9 digits, so small rates stay exact: 1 VND in EUR is 35.839559. */
export function rateToMicros(rate: number): number {
  return Number((rate * 1_000_000).toPrecision(9));
}

/**
 * Converts a minor amount of an expense into the trip's base currency.
 *
 * The rate is the one frozen on the expense when it was logged, not today's —
 * otherwise last week's dinner changes price every time you open the app.
 * The decimals shift matters: €5.00 is 500 cents, but ¥872 is 872 yen.
 * A pending rate gives 0.
 */
export function toBaseMinor(amountMinor: number, expense: Rated, baseCurrency: string): number {
  const shift = decimalsFor(baseCurrency) - decimalsFor(expense.currency);
  const raw = amountMinor * expense.rateToBaseMicros;
  // Divide rather than multiply by 0.01, which is not exact in floating point.
  return Math.round(shift >= 0 ? (raw * 10 ** shift) / 1_000_000 : raw / (1_000_000 * 10 ** -shift));
}

/** '1 EUR = ¥174.42', the rate saved on the expense. null if same currency or pending. */
export function formatRate(expense: Rated, baseCurrency: string): string | null {
  if (expense.currency === baseCurrency || isRatePending(expense)) return null;
  const rate = expense.rateToBaseMicros / 1_000_000;
  // Below 1, four digits after the zeros: ₩1 = $0.0006834.
  const shown = rate >= 1 ? rate.toFixed(2) : String(Number(rate.toPrecision(4)));
  return `1 ${expense.currency} = ${currencySymbol(baseCurrency)}${shown}`;
}

/** '¥872 (€5.00)', '¥1,480', or '€5.00, rate pending'. */
export function formatInBase(t: T, expense: Rated & { amountMinor: number }, baseCurrency: string): string {
  const original = formatMoney(expense.amountMinor, expense.currency);
  if (expense.currency === baseCurrency) return original;
  if (isRatePending(expense)) return t('{amount}, rate pending', { amount: original });
  return `${formatMoney(toBaseMinor(expense.amountMinor, expense, baseCurrency), baseCurrency)} (${original})`;
}

export type ExpenseLike = Rated & {
  amountMinor: number;
  shares: { personId: string; shareAmountMinor: number }[];
};

/**
 * Each share in the base currency, adding up to the converted total.
 *
 * Rounding each share alone can be off: €10 as 334/333/333 cents gives
 * ¥583 + ¥581 + ¥581 = ¥1,745, but the total is ¥1,744. The extra yen moves
 * onto the first shares, so the balances still sum to zero.
 */
export function sharesInBase(
  expense: ExpenseLike,
  baseCurrency: string
): { personId: string; minor: number }[] {
  const converted = expense.shares.map((s) => ({
    personId: s.personId,
    minor: toBaseMinor(s.shareAmountMinor, expense, baseCurrency),
  }));
  let diff =
    toBaseMinor(expense.amountMinor, expense, baseCurrency) -
    converted.reduce((sum, s) => sum + s.minor, 0);
  for (let i = 0; diff !== 0 && converted.length > 0; i = (i + 1) % converted.length) {
    const step = Math.sign(diff);
    converted[i].minor += step;
    diff -= step;
  }
  return converted;
}

export type TripTotals = {
  /** Everything spent, in the trip's base currency, minor units. */
  totalMinor: number;
  /** What the given person owes of it, in base currency, minor units. */
  yourShareMinor: number;
};

/**
 * Trip totals, derived from the expenses rather than stored.
 *
 * Storing a running balance means every edit has to fan out and rewrite it,
 * and any bug leaves numbers that disagree with the rows they came from —
 * see the note in db/schema/index.ts.
 */
export function tripTotals(
  expenses: ExpenseLike[],
  baseCurrency: string,
  selfPersonId?: string | null
): TripTotals {
  let totalMinor = 0;
  let yourShareMinor = 0;

  for (const expense of expenses) {
    totalMinor += toBaseMinor(expense.amountMinor, expense, baseCurrency);
    if (!selfPersonId) continue;
    for (const share of sharesInBase(expense, baseCurrency)) {
      if (share.personId === selfPersonId) yourShareMinor += share.minor;
    }
  }

  return { totalMinor, yourShareMinor };
}

export type ExpenseCategory = 'transit' | 'stay' | 'food' | 'other';

export const EXPENSE_CATEGORIES: ExpenseCategory[] = ['food', 'transit', 'stay', 'other'];

export const CATEGORY_LABEL: Record<ExpenseCategory, Label> = {
  food: 'Food',
  transit: 'Transit',
  stay: 'Stay',
  other: 'Other',
};

/** Colour carries meaning, one accent per category. The same in both themes. */
export const CATEGORY_COLOR: Record<ExpenseCategory, string> = {
  transit: light.transit,
  stay: light.stay,
  food: light.place,
  other: light.subtle,
};

export function asCategory(value: string | null): ExpenseCategory {
  return value === 'transit' || value === 'stay' || value === 'food' ? value : 'other';
}

export type PaidExpense = ExpenseLike & { paidByPersonId: string; category: string | null };

export type PersonBalance = {
  personId: string;
  /** What they put in, in base currency. */
  paidMinor: number;
  /** What they owe of the total, in base currency. */
  shareMinor: number;
  /** Paid back to others minus received from others (settlements). */
  settledMinor: number;
  /** paid − share + settled. Positive means the trip owes them. */
  netMinor: number;
};

/** A recorded repayment, in base currency (db/schema/settlements.ts). */
export type SettlementLike = { fromPersonId: string; toPersonId: string; amountMinor: number };

/**
 * Per-person balances, derived from the rows.
 *
 * Deliberately not stored: every edit to any expense would have to fan out and
 * rewrite them, and any bug leaves numbers that disagree with the underlying
 * rows with no way to tell which is right.
 *
 * Settlements move money between two people, so they keep the sum at zero:
 * the payer's balance goes up, the receiver's goes down.
 */
export function personBalances(
  expenses: PaidExpense[],
  personIds: string[],
  baseCurrency: string,
  settlements: SettlementLike[] = []
): PersonBalance[] {
  const paid = new Map<string, number>();
  const share = new Map<string, number>();
  const settled = new Map<string, number>();

  for (const expense of expenses) {
    const inBase = toBaseMinor(expense.amountMinor, expense, baseCurrency);
    paid.set(expense.paidByPersonId, (paid.get(expense.paidByPersonId) ?? 0) + inBase);
    for (const s of sharesInBase(expense, baseCurrency)) {
      share.set(s.personId, (share.get(s.personId) ?? 0) + s.minor);
    }
  }

  for (const s of settlements) {
    settled.set(s.fromPersonId, (settled.get(s.fromPersonId) ?? 0) + s.amountMinor);
    settled.set(s.toPersonId, (settled.get(s.toPersonId) ?? 0) - s.amountMinor);
  }

  return personIds.map((personId) => {
    const paidMinor = paid.get(personId) ?? 0;
    const shareMinor = share.get(personId) ?? 0;
    const settledMinor = settled.get(personId) ?? 0;
    return {
      personId,
      paidMinor,
      shareMinor,
      settledMinor,
      netMinor: paidMinor - shareMinor + settledMinor,
    };
  });
}

/** Totals per category, biggest first, for the stacked bar and its legend. */
export function categoryTotals(
  expenses: PaidExpense[],
  baseCurrency: string
): { category: ExpenseCategory; totalMinor: number }[] {
  const totals = new Map<ExpenseCategory, number>();
  for (const expense of expenses) {
    const key = asCategory(expense.category);
    totals.set(key, (totals.get(key) ?? 0) + toBaseMinor(expense.amountMinor, expense, baseCurrency));
  }
  return [...totals.entries()]
    .map(([category, totalMinor]) => ({ category, totalMinor }))
    .filter((entry) => entry.totalMinor !== 0)
    .sort((a, b) => b.totalMinor - a.totalMinor);
}

/**
 * Parses typed text into integer minor units for a currency.
 *
 * Returns null for anything that is not a usable amount, so callers can keep
 * the save button disabled rather than storing a NaN.
 */
export function parseAmountToMinor(text: string, code: string): number | null {
  const cleaned = text.replace(/[\s,]/g, '');
  if (!cleaned) return null;
  if (!/^\d*(\.\d*)?$/.test(cleaned)) return null;

  const decimals = decimalsFor(code);
  const [whole = '', fraction = ''] = cleaned.split('.');
  if (decimals === 0) {
    // Typing "1480.7" into a yen field is a slip, not 1480.7 yen.
    const value = Number(whole || '0');
    return Number.isFinite(value) ? Math.round(value) : null;
  }

  const padded = (fraction + '00').slice(0, 2);
  const value = Number(whole || '0') * 100 + Number(padded || '0');
  return Number.isFinite(value) ? value : null;
}

/** The amount as the field shows it: 550 -> '5.50' in EUR, 2500 -> '2500' in CLP. */
export function minorToInput(amountMinor: number, code: string): string {
  if (decimalsFor(code) === 0) return String(amountMinor);
  return `${Math.floor(amountMinor / 100)}.${String(amountMinor % 100).padStart(2, '0')}`;
}

/** Groups the integer part with commas: '1234556' -> '1,234,556'. */
export function groupDigits(value: string): string {
  const [whole = '', fraction] = value.split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return fraction === undefined ? grouped : `${grouped}.${fraction}`;
}

/**
 * Cleans typed input down to a usable amount.
 *
 * Returns null when the result would exceed `maxDigits`, so the caller can
 * reject the keystroke rather than truncate — silently shortening a pasted
 * number turns it into a different, plausible-looking amount.
 */
export function sanitizeAmountInput(
  text: string,
  code: string,
  maxDigits: number
): string | null {
  const decimals = decimalsFor(code);
  let cleaned = text.replace(/[^\d.]/g, '');

  if (decimals === 0) {
    cleaned = cleaned.replace(/\./g, '');
  } else {
    const firstDot = cleaned.indexOf('.');
    if (firstDot !== -1) {
      const whole = cleaned.slice(0, firstDot);
      const fraction = cleaned.slice(firstDot + 1).replace(/\./g, '').slice(0, decimals);
      cleaned = `${whole}.${fraction}`;
    }
  }

  if ((cleaned.match(/\d/g)?.length ?? 0) > maxDigits) return null;
  return cleaned;
}
