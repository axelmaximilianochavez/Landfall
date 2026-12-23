import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState, useSyncExternalStore } from 'react';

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
  let current = first;
  const listeners = new Set<() => void>();

  const change = (next: Choice) => {
    current = next;
    onChange?.(next);
    listeners.forEach((listener) => listener());
  };
  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  };
  const get = () => current;

  return {
    get,
    useChoice: () => useSyncExternalStore(subscribe, get, get),
    pick(next: Choice) {
      change(next);
      AsyncStorage.setItem(key, next).catch(() => {});
    },
    /** Reads the saved choice at the start. True when done. */
    useSaved(): boolean {
      const [ready, setReady] = useState(false);
      useEffect(() => {
        AsyncStorage.getItem(key)
          .then((saved) => change(choices.find((choice) => choice === saved) ?? current))
          .catch(() => {})
          .finally(() => setReady(true));
      }, []);
      return ready;
    },
  };
}
