import { useEffect, useState } from 'react';

import { supabase } from '@/lib/supabase';

import { db } from '../client';
import { getState, setState } from './engine';
import { useSyncStatus } from './status';

/** What the uploaded photos of your events take in the cloud. */
export type PhotoSpace = { photos: number; bytes: number };

const KEY = 'photo_space';

/** The last answer, saved on this phone. */
export function savedPhotoSpace(): PhotoSpace | null {
  const value = getState(db, KEY);
  return value ? (JSON.parse(value) as PhotoSpace) : null;
}

/** Asks the server (*_photo_space.sql), and saves the answer. */
export async function loadPhotoSpace(): Promise<PhotoSpace> {
  const { data, error } = await supabase().rpc('my_photo_space').single<PhotoSpace>();
  if (error) throw new Error(error.message);
  setState(db, KEY, JSON.stringify(data));
  return data;
}

/** The saved answer at once, then a new one after each sync and upload. */
export function usePhotoSpace(): PhotoSpace | null {
  const { lastSyncedAt, photosLeft } = useSyncStatus();
  const uploading = !!photosLeft;
  const [space, setSpace] = useState(savedPhotoSpace);

  useEffect(() => {
    if (!lastSyncedAt || uploading) return;
    let active = true;
    loadPhotoSpace()
      .then((next) => {
        if (active) setSpace(next);
      })
      // Offline: the saved answer stays.
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [lastSyncedAt, uploading]);

  return space;
}
