import { useMutation } from '@tanstack/react-query';

import { getT } from '@/lib/i18n';
import { readAnswer } from '@/lib/online';
import { serverError, supabase } from '@/lib/supabase';

import { askResult, type AskResult } from './ask-to-pay-types';

/** Sends "Ana asks you to pay" with your text to a friend's phone. */
export async function askToPay({ tripId, payerId, message }: {
  tripId: string;
  payerId: string;
  message: string;
}): Promise<AskResult> {
  const { data, error } = await supabase().rpc('ask_to_pay', { on_trip: tripId, payer_id: payerId, message });
  if (error) throw serverError(error, getT()("Couldn't send it. Check your connection and try again."));
  return readAnswer(askResult, data);
}

export const useAskToPay = () => useMutation({ mutationFn: askToPay });
