// Web does not sync (see index.web.ts), so there is nothing to count.
import type { PhotoSpace } from './sync-types';

export function usePhotoSpace(): PhotoSpace | null {
  return null;
}
