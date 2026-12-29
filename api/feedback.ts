import { useMutation } from '@tanstack/react-query';
import { Platform } from 'react-native';

import { appVersion } from '@/lib/app-version';
import { getT } from '@/lib/i18n';
import { supabase } from '@/lib/supabase';

/** Longest message. The server has the same limit (*_feedback.sql). */
export const FEEDBACK_MAX = 1000;

/** 'Android 16, Pixel 9 Pro'. It helps to find a problem. */
function phoneModel(): string {
  if (Platform.OS !== 'android') return Platform.OS;
  const { Release, Model } = Platform.constants;
  return `Android ${Release}, ${Model}`;
}

/** Saves a message for us on the server. Throws with a text to show when it did not work. */
export async function sendFeedback(message: string): Promise<void> {
  const t = getT();
  const { data, error } = await supabase().rpc('send_feedback', {
    message,
    app_version: appVersion(),
    phone: phoneModel(),
  });
  if (error) throw new Error(t("Couldn't send it. Check your connection and try again."));
  if (data === 'too_many') throw new Error(t('You sent a lot of messages today. Please try again tomorrow.'));
}

export const useSendFeedback = () => useMutation({ mutationFn: sendFeedback });
