import { useSyncExternalStore } from 'react';

/** A value that lives outside React, and that every screen can follow. `first` runs once, when it is first read. */
export function createStore<Value>(first: () => Value) {
  let box: { value: Value } | undefined;
  const listeners = new Set<() => void>();

  const get = () => (box ??= { value: first() }).value;
  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  };

  return {
    get,
    set(value: Value) {
      box = { value };
      listeners.forEach((listener) => listener());
    },
    useValue: () => useSyncExternalStore(subscribe, get, get),
  };
}
