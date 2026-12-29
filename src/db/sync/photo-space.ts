import { useEffect, useState } from 'react';

import { logError } from '@/lib/error';
import { readAnswer } from '@/lib/online';
import { serverError, supabase } from '@/lib/supabase';

import { db } from '../client';
import { getState, setState } from './engine';
import { useSyncStatus } from './status';
import { photoSpace, type PhotoSpace } from './sync-types';

const KEY = 'photo_space';

/** The last answer, saved on this phone. */
export function savedPhotoSpace(): PhotoSpace | null {
  const value = getState(db, KEY);
  return value ? (JSON.parse(value) as PhotoSpace) : null;
}

/** Asks the server (*_photo_space.sql), and saves the answer. */
export async function loadPhotoSpace(): Promise<PhotoSpace> {
  const { data, error } = await supabase().rpc('my_photo_space').single();
  if (error) throw serverError(error);
  const space = readAnswer(photoSpace, data);
  setState(db, KEY, JSON.stringify(space));
  return space;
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
      .catch((error) => logError(error, 'photo space'));
    return () => {
      active = false;
    };
  }, [lastSyncedAt, uploading]);

  return space;
}
