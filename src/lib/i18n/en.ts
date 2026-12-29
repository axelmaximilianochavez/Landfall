import type { Key } from './index';

/** Only the texts whose key is not the English itself: one word, two meanings. */
export const en: Partial<Record<Key, string>> = {
  'From (date)': 'From',
  'To (date)': 'To',
};
