import { useEffect, useState } from 'react';

import { getRate } from '@/lib/fx';

/**
 * How much 1 `from` was in `to` on that day. undefined: still loading, or not
 * needed. null: nobody could say, for example offline.
 */
export function useExchangeRate(from: string, to: string, day: string, needed: boolean): number | null | undefined {
  const [answer, setAnswer] = useState<{ question: string; rate: number | null }>();
  const question = `${from}-${to}-${day}`;

  useEffect(() => {
    if (!needed) return;
    let active = true;
    getRate(from, to, day).then((rate) => {
      if (active) setAnswer({ question, rate });
    });
    return () => {
      active = false;
    };
  }, [question, from, to, day, needed]);

  // An answer to another question is of no use.
  return answer?.question === question ? answer.rate : undefined;
}
