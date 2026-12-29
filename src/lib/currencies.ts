import type { Label, T } from './i18n';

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
 * has (api/exchange-rate/exchange-rate.ts); the rest come from the backup source.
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
