import { useState } from 'react';

/**
 * A pop-up that asks about one thing, like "Delete Lunch?". The thing is kept
 * while the pop-up fades out, so its words do not change on the way.
 */
export function useAsking<T>() {
  const [about, setAbout] = useState<T>();
  const [open, setOpen] = useState(false);
  return {
    about,
    open,
    ask: (next: T) => {
      setAbout(next);
      setOpen(true);
    },
    close: () => setOpen(false),
  };
}
