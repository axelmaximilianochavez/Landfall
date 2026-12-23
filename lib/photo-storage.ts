import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

import type { PhotoFiles } from '@/db/sync/photo-files';

import { getT } from './i18n';
import { supabase } from './supabase';

/** The private bucket. Its rules: supabase/migrations/…_photo_storage.sql. */
export const PHOTO_BUCKET = 'trip-photos';

// Sharp on a phone screen, and about 150-400 KB.
const LONGEST_SIDE = 1600;
const QUALITY = 0.7;

/** Is this file on this phone? */
export function isOnPhone(uri: string): boolean {
  try {
    return new File(uri).exists;
  } catch {
    return false;
  }
}

/**
 * A small JPEG copy, in the cache. Null if the picture cannot be read. The
 * copy has no hidden data, so where it was taken is not inside the file.
 */
async function shrink(uri: string): Promise<File | null> {
  try {
    const full = await ImageManipulator.manipulate(uri).renderAsync();
    const side = full.width >= full.height ? 'width' : 'height';
    const small =
      full[side] > LONGEST_SIDE
        ? await ImageManipulator.manipulate(full).resize({ [side]: LONGEST_SIDE }).renderAsync()
        : full;
    const saved = await small.saveAsync({ compress: QUALITY, format: SaveFormat.JPEG });
    return new File(saved.uri);
  } catch {
    return null;
  }
}

export const photoStorage: PhotoFiles = {
  isOnPhone,

  async upload(uri, path) {
    const copy = await shrink(uri);
    if (!copy) return false;
    try {
      const { error } = await supabase()
        .storage.from(PHOTO_BUCKET)
        .upload(path, await copy.arrayBuffer(), { contentType: 'image/jpeg', cacheControl: '31536000' });
      if (error) checkUpload(error);
      return true;
    } finally {
      copy.delete();
    }
  },

  async remove(paths) {
    const { error } = await supabase().storage.from(PHOTO_BUCKET).remove(paths);
    if (error) throw error;
  },
};

/** "Already there" is fine: it was uploaded before. Other errors are thrown, in simple words. */
function checkUpload(error: { message: string; statusCode?: string | number }): void {
  const code = Number(error.statusCode);
  if (code === 409) return;
  if (code === 403) throw new Error(getT()('There is no room for more photos in this event.'));
  throw new Error(error.message);
}
