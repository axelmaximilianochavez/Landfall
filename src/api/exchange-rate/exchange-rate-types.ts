import { z } from 'zod';

const rate = z.number().positive();

// Only the currency we need is checked: one bad rate among 200 is no problem.

/** Frankfurter: `{ rates: { JPY: 150.2 } }` */
export const frankfurterAnswer = (to: string) => z.object({ rates: z.object({ [to]: rate }) });

/** currency-api: `{ usd: { jpy: 150.2, … } }` */
export const currencyApiAnswer = (from: string, to: string) => z.object({ [from]: z.object({ [to]: rate }) });
