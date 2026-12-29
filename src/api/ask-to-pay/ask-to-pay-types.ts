import { z } from 'zod';

/** What public.ask_to_pay answers. The meaning is in *_payment_alerts.sql. */
export const askResult = z.enum(['sent', 'no_phone', 'too_soon']);
export type AskResult = z.infer<typeof askResult>;
