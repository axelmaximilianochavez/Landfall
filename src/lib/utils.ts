import { clsx, type ClassValue } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

import { TYPE } from '@/theme/tokens';

// Without this, `text-title` (a size) and `text-subtle` (a colour) look like the same thing.
const twMerge = extendTailwindMerge({
  extend: { classGroups: { 'font-size': [{ text: Object.keys(TYPE) }] } },
});

/** Joins classes. A later one wins over an earlier one of the same kind. */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
