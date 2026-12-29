import { useEffect, useState } from 'react';

/** true for a moment after you call it, like "Copied" on a button. Never fires after the screen is gone. */
export function useFlash(ms = 1800): [on: boolean, flash: () => void] {
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (!on) return;
    const timer = setTimeout(() => setOn(false), ms);
    return () => clearTimeout(timer);
  }, [on, ms]);
  return [on, () => setOn(true)];
}
