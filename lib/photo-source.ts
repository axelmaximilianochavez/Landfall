import type { ImageSource } from 'expo-image';
import { useEffect, useState } from 'react';

import { isOnPhone, PHOTO_BUCKET } from './photo-storage';
import { supabase } from './supabase';

/**
 * Where to load a photo from: the file on this phone, else the cloud. The
 * cloud copy is kept on the phone after the first load. Null while not known.
 */
export function usePhotoSource({
  uri,
  storagePath,
}: {
  uri: string | null;
  storagePath: string | null;
}): ImageSource | null {
  const cloudPath = storagePath && !(uri && isOnPhone(uri)) ? storagePath : null;
  // Only people on the trip may load it, so the request says who is asking.
  const [token, setToken] = useState<string | null>(null);

  useEffect(() => {
    if (!cloudPath) return;
    let active = true;
    accessToken().then((next) => active && setToken(next));
    return () => {
      active = false;
    };
  }, [cloudPath]);

  if (!cloudPath) return uri ? { uri } : null;
  if (token === null) return null;
  return {
    uri: `${process.env.EXPO_PUBLIC_SUPABASE_URL}/storage/v1/object/authenticated/${PHOTO_BUCKET}/${cloudPath}`,
    headers: { Authorization: `Bearer ${token}` },
    cacheKey: cloudPath,
  };
}

/** Empty when signed out or offline: a photo loaded before still shows. */
async function accessToken(): Promise<string> {
  try {
    const { data } = await supabase().auth.getSession();
    return data.session?.access_token ?? '';
  } catch {
    return '';
  }
}
