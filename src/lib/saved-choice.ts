import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';

import { createStore } from './store';

/**
 * One choice from Settings, kept on this phone (language, theme).
 *
 * `first` is used until something is picked. `onChange` also runs once after
 * the saved choice is read.
 */
export function savedChoice<Choice extends string>(
  key: string,
  choices: readonly Choice[],
  first: Choice,
  onChange?: (choice: Choice) => void
) {
  const store = createStore(() => first);
  const change = (next: Choice) => {
    onChange?.(next);
    store.set(next);
  };

  return {
    get: store.get,
    useChoice: store.useValue,
    pick(next: Choice) {
      change(next);
      AsyncStorage.setItem(key, next).catch(() => {});
    },
    /** Reads the saved choice at the start. True when done. */
    useSaved(): boolean {
      const [ready, setReady] = useState(false);
      useEffect(() => {
        AsyncStorage.getItem(key)
          .then((saved) => change(choices.find((choice) => choice === saved) ?? store.get()))
          .catch(() => {})
          .finally(() => setReady(true));
      }, []);
      return ready;
    },
  };
}
