import { unavailable } from '../unavailable';

export type { NewPhotoInput } from './photos';

type Native = typeof import('./photos');

/** No database on web (see db/client.web.ts), so there are never any photos. */
export const useItemPhotos: Native['useItemPhotos'] = () => ({ photos: [] });

export const addPhoto: Native['addPhoto'] = unavailable;
export const updatePhotoTitle: Native['updatePhotoTitle'] = unavailable;
export const setPhotoFile: Native['setPhotoFile'] = unavailable;
export const removePhoto: Native['removePhoto'] = unavailable;
