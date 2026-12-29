import { requireOptionalNativeModule } from 'expo';
import { Directory, File, Paths } from 'expo-file-system';
import type { ImageSource } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';

import { exifDate } from '@/lib/date';
import type { Label } from '@/lib/i18n';
import { newId } from '@/lib/id';
import { FILE_LIMIT_MS } from '@/lib/online';

type MediaLibrary = typeof import('expo-media-library');

/** The album photos land in, in the phone's own Photos / Gallery app. */
const ALBUM_NAME = 'Landfall';

/**
 * Whether this build can save to an album at all.
 *
 * Expo Go does not ship the media library's native module, and the package
 * throws the moment it is imported without it — so it is never imported at
 * the top of a file. This checks for the module without loading the package,
 * and takePhoto() loads it only once it is known to be there.
 */
const photosSupported = requireOptionalNativeModule('ExpoMediaLibraryNext') != null;

export type CapturedPhoto = {
  /** Its id in the phone's library. null for one picked from the gallery. */
  assetId: string | null;
  uri: string;
  takenAt: Date;
  lat: number | null;
  lng: number | null;
  locationLabel: string | null;
};

export type PhotoProblem = 'unsupported' | 'canceled' | 'camera-denied' | 'library-denied' | 'failed';

export type CaptureResult = { ok: true; photo: CapturedPhoto } | { ok: false; reason: PhotoProblem };

/** What to tell the user when a photo did not work. null: say nothing. */
export const PHOTO_PROBLEM: Record<PhotoProblem, Label | null> = {
  unsupported: 'Photos need the installed Landfall app — Expo Go cannot save to an album.',
  canceled: null,
  'camera-denied': 'Landfall needs the camera to take a photo. Allow it in Settings.',
  'library-denied': 'Landfall needs your photo library to save into its album. Allow it in Settings.',
  failed: 'The photo could not be saved. Try again.',
};

/**
 * Opens the native camera and files the shot in the Landfall album.
 *
 * Location is where the phone is at capture, from the device — not the photo's
 * EXIF, which camera apps strip or leave out depending on their own settings.
 * It is optional: refusing location still saves the photo. Pass
 * `locate: false` to skip it (a receipt does not need a place).
 */
export async function takePhoto({ locate: wantPlace = true } = {}): Promise<CaptureResult> {
  if (!photosSupported) return { ok: false, reason: 'unsupported' };
  const media: MediaLibrary = await import('expo-media-library');

  const camera = await ImagePicker.requestCameraPermissionsAsync();
  if (!camera.granted) return { ok: false, reason: 'camera-denied' };

  // Read access as well as write: finding the existing Landfall album means
  // looking through the library. Photos only — no video or audio prompt.
  const library = await media.requestPermissionsAsync(false, ['photo']);
  if (!library.granted) return { ok: false, reason: 'library-denied' };

  // The prompt is answered BEFORE the camera opens — two system sheets at
  // once fight each other. The fix itself then runs while the photo is being
  // framed, so it is usually ready by the time the shutter goes.
  const locationAllowed =
    wantPlace &&
    (await Location.requestForegroundPermissionsAsync()
      .then((p) => p.granted)
      .catch(() => false));
  const where = locationAllowed ? locate() : Promise.resolve(null);

  const shot = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.85 });
  if (shot.canceled || !shot.assets?.[0]) return { ok: false, reason: 'canceled' };

  try {
    const asset = await saveToAlbum(media, shot.assets[0].uri);
    const position = await where;
    return {
      ok: true,
      photo: {
        assetId: asset.id,
        uri: await asset.getUri(),
        takenAt: new Date(),
        lat: position?.lat ?? null,
        lng: position?.lng ?? null,
        locationLabel: position ? await labelFor(position) : null,
      },
    };
  } catch {
    return { ok: false, reason: 'failed' };
  }
}

/**
 * Saves into the Landfall album, creating it the first time.
 *
 * Creating it MOVES the first photo in rather than copying, so it is not left
 * behind in Pictures as a duplicate. The asset is read back from the new album
 * because a move can give it a new identity on Android.
 */
async function saveToAlbum({ Album, Asset }: MediaLibrary, fileUri: string) {
  const existing = await Album.get(ALBUM_NAME);
  if (existing) return Asset.create(fileUri, existing);

  const loose = await Asset.create(fileUri);
  const album = await Album.create(ALBUM_NAME, [loose], true);
  const [moved] = await album.getAssets();
  return moved ?? loose;
}

type Position = { lat: number; lng: number };

async function locate(): Promise<Position | null> {
  try {
    // A fix from the last minute is as good as a new one for "where was I",
    // and costs nothing; otherwise ask for one, but do not wait forever.
    const recent = await Location.getLastKnownPositionAsync({ maxAge: 60_000 });
    const fix =
      recent ??
      (await Promise.race([
        Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 8_000)),
      ]));
    return fix ? { lat: fix.coords.latitude, lng: fix.coords.longitude } : null;
  } catch {
    return null;
  }
}

/** 'Jongno-gu, Seoul' — the phone's own geocoder, so no API and no cost. */
async function labelFor({ lat, lng }: Position): Promise<string | null> {
  try {
    const [address] = await Location.reverseGeocodeAsync({ latitude: lat, longitude: lng });
    if (!address) return null;
    const parts = [address.district ?? address.subregion, address.city ?? address.region];
    return [...new Set(parts.filter(Boolean))].join(', ') || null;
  } catch {
    return null;
  }
}

/**
 * Picks one picture from the gallery. No permission needed: the system
 * picker hands over only the chosen file. The uri is a temporary copy, so
 * call keepPhoto() before saving it. There is no location: the phone is not
 * where the picture was taken.
 */
export async function pickPhoto(): Promise<CaptureResult> {
  try {
    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.85,
      exif: true,
    });
    const file = picked.assets?.[0];
    if (picked.canceled || !file) return { ok: false, reason: 'canceled' };
    return {
      ok: true,
      photo: {
        assetId: null,
        uri: file.uri,
        takenAt: exifDate(file.exif?.DateTimeOriginal) ?? new Date(),
        lat: null,
        lng: null,
        locationLabel: null,
      },
    };
  } catch {
    return { ok: false, reason: 'failed' };
  }
}

/**
 * Saves a friend's photo, which is only in the cloud, to this phone's
 * Landfall album. Returns the file's address on this phone.
 */
export async function savePhotoToPhone({
  uri,
  headers,
}: Pick<ImageSource, 'uri' | 'headers'>): Promise<{ ok: true; uri: string } | { ok: false; reason: PhotoProblem }> {
  if (!photosSupported) return { ok: false, reason: 'unsupported' };
  const file = new File(Paths.cache, `${newId()}.jpg`);
  try {
    const media: MediaLibrary = await import('expo-media-library');
    const library = await media.requestPermissionsAsync(false, ['photo']);
    if (!library.granted) return { ok: false, reason: 'library-denied' };

    await File.downloadFileAsync(uri!, file, { headers, signal: AbortSignal.timeout(FILE_LIMIT_MS) });
    const asset = await saveToAlbum(media, file.uri);
    return { ok: true, uri: await asset.getUri() };
  } catch {
    return { ok: false, reason: 'failed' };
  } finally {
    if (file.exists) file.delete();
  }
}

/** Where picked pictures are kept, inside the app's own files. */
const keptDir = () => new Directory(Paths.document, 'photos');

/**
 * Makes a picture safe to save. A temporary file (in the cache, which the
 * phone may clear) is copied to the app's files; anything else is kept as is.
 */
export async function keepPhoto(uri: string): Promise<string> {
  if (!uri.startsWith(Paths.cache.uri)) return uri;
  const dir = keptDir();
  dir.create({ idempotent: true, intermediates: true });
  const source = new File(uri);
  const copy = new File(dir, `${newId()}${source.extension || '.jpg'}`);
  await source.copy(copy);
  return copy.uri;
}

/** Deletes the app's own copies of pictures. Album photos stay: they are the user's. */
export function deleteKeptPhotos(): void {
  for (const dir of [keptDir(), new Directory(Paths.cache, 'ImagePicker')]) if (dir.exists) dir.delete();
}

/**
 * Deletes a picture only if it is one of the app's own copies. Album
 * photos stay: they are the user's, like on places.
 */
export function dropPhoto(uri: string | null | undefined): void {
  if (!uri || !uri.startsWith(keptDir().uri)) return;
  try {
    const file = new File(uri);
    if (file.exists) file.delete();
  } catch {
    // Nothing to do: a leftover file is harmless.
  }
}
