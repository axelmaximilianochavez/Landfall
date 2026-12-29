import { useMutation } from '@tanstack/react-query';

import { getT } from '@/lib/i18n';
import { serverError, supabase } from '@/lib/supabase';

export type AskResult = 'sent' | 'no_phone' | 'too_soon';

/**
 * Sends "Ana asks you to pay" with your text to a friend's phone. What the
 * answers mean is in the server's ask_to_pay (*_payment_alerts.sql).
 */
export async function askToPay({ tripId, payerId, message }: {
  tripId: string;
  payerId: string;
  message: string;
}): Promise<AskResult> {
  const { data, error } = await supabase().rpc('ask_to_pay', { on_trip: tripId, payer_id: payerId, message });
  if (error) throw serverError(error, getT()("Couldn't send it. Check your connection and try again."));
  return data as AskResult;
}

export const useAskToPay = () => useMutation({ mutationFn: askToPay });
