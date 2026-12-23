import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Linking,
  Modal,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { addPhoto, removePhoto, updatePhotoTitle, useItemPhotos } from '@/db/queries/photos';
import type { ItemKind, Photo } from '@/db/schema';
import { toISODate } from '@/lib/date';
import {
  ALBUM_NAME,
  PHOTO_PROBLEM,
  photosSupported,
  takePhoto,
  type CaptureResult,
} from '@/lib/photo-capture';
import { MORE_PHOTOS_TIP, photoLimitNote } from '@/lib/photo-limit';
import { usePhotoSource } from '@/lib/photo-source';
import { mapsUrlFor } from '@/lib/places';
import { formatDayLabel } from '@/lib/timeline';

const MUTED = '#8A8D95';

/**
 * Photos of a stay or a place: a camera button, and the shots in a grid.
 * There is a limit for each (lib/photo-limit.ts).
 * The images live in the phone's Landfall album, with a copy in the cloud for
 * the friends on the trip; see db/schema/photos.ts.
 */
export function ItemPhotos({ tripId, itemId, kind }: { tripId: string; itemId: string; kind: ItemKind }) {
  const { photos } = useItemPhotos(itemId);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<CaptureResult | null>(null);
  // The photo open in the sheet. A fresh one opens straight away, for a title.
  const [openId, setOpenId] = useState<string | null>(null);
  const open = photos.find((photo) => photo.id === openId);

  const capture = async () => {
    setBusy(true);
    setProblem(null);
    const result = await takePhoto();
    setBusy(false);
    if (!result.ok) {
      setProblem(result);
      return;
    }
    const id = addPhoto({ tripId, itemId, ...result.photo });
    setOpenId(id);
  };

  const fullNote = photoLimitNote(kind, photos.length);
  const message = problem && !problem.ok ? PHOTO_PROBLEM[problem.reason] : null;
  const toSettings = problem && !problem.ok && problem.reason.endsWith('-denied');

  return (
    <View className="gap-3">
      <View className="flex-row items-center justify-between">
        <Text variant="monoSm">PHOTOS{photos.length ? ` · ${photos.length}` : ''}</Text>
        <Button
          variant="outline"
          size="chip"
          onPress={capture}
          disabled={busy || !photosSupported || !!fullNote}
        >
          <View className="flex-row items-center gap-[6px]">
            <MaterialCommunityIcons name="camera-outline" size={16} color="#14161A" />
            <Text className="text-[13px]">{busy ? 'Saving…' : 'Take photo'}</Text>
          </View>
        </Button>
      </View>

      {!photosSupported ? (
        <Text variant="caption">{PHOTO_PROBLEM.unsupported}</Text>
      ) : null}

      {message ? (
        <View className="gap-1">
          <Text variant="caption" className="text-owed-strong">
            {message}
          </Text>
          {toSettings ? (
            <Pressable onPress={() => Linking.openSettings()} accessibilityRole="link">
              <Text variant="caption" className="text-foreground underline">
                Open Settings
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {photos.length ? (
        <View className="flex-row flex-wrap justify-between gap-y-4">
          {photos.map((photo) => (
            <PhotoTile key={photo.id} photo={photo} onPress={() => setOpenId(photo.id)} />
          ))}
        </View>
      ) : (
        <Text variant="bodySm" className="text-muted-foreground">
          {`Nothing yet. Photos you take here are saved to the ${ALBUM_NAME} album in your gallery.`}
        </Text>
      )}

      {fullNote ? (
        <View className="gap-1">
          <Text variant="caption">{fullNote}</Text>
          <Text variant="caption">{MORE_PHOTOS_TIP}</Text>
        </View>
      ) : null}

      <Modal
        visible={!!open}
        transparent
        animationType="slide"
        onRequestClose={() => setOpenId(null)}
        statusBarTranslucent
      >
        {/* Keyed by photo, so the title field starts from that photo's title. */}
        {open ? <PhotoSheet key={open.id} photo={open} onClose={() => setOpenId(null)} /> : null}
      </Modal>
    </View>
  );
}

function PhotoTile({ photo, onPress }: { photo: Photo; onPress: () => void }) {
  const source = usePhotoSource(photo);
  return (
    <Pressable onPress={onPress} accessibilityRole="button" className="w-[48%] gap-[6px] active:opacity-80">
      <Image
        source={source}
        style={{ width: '100%', aspectRatio: 1, borderRadius: 12, backgroundColor: '#EFEDE6' }}
        contentFit="cover"
        recyclingKey={photo.id}
      />
      <Text variant="body" className="font-body-medium" numberOfLines={1}>
        {photo.title || 'Untitled'}
      </Text>
      {photo.locationLabel ? (
        <View className="flex-row items-center gap-1">
          <MaterialCommunityIcons name="map-marker-outline" size={13} color={MUTED} />
          <Text variant="caption" numberOfLines={1} className="flex-1">
            {photo.locationLabel}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}

function clockOf(date: Date) {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

/** The photo large, with its title, where and when, and a way to take it off. */
function PhotoSheet({ photo, onClose }: { photo: Photo; onClose: () => void }) {
  const [title, setTitle] = useState(photo.title ?? '');
  const source = usePhotoSource(photo);
  const located = photo.lat != null && photo.lng != null;

  const save = () => {
    updatePhotoTitle(photo.id, title.trim() || null);
    onClose();
  };

  const openMap = () => {
    if (photo.lat == null || photo.lng == null) return;
    Linking.openURL(mapsUrlFor({ name: photo.title ?? 'Photo', lat: photo.lat, lng: photo.lng })).catch(
      () => {}
    );
  };

  return (
    <Pressable onPress={onClose} className="flex-1 justify-end">
      <View style={StyleSheet.absoluteFill} className="bg-foreground/60" />
      <KeyboardAvoidingView behavior="padding">
        <Pressable onPress={() => {}} className="bg-background gap-4 rounded-t-4xl px-5 pb-8 pt-3">
          <View className="bg-input h-1 w-[38px] self-center rounded-full" />

          <Image
            source={source}
            style={{ width: '100%', aspectRatio: 4 / 3, borderRadius: 16, backgroundColor: '#EFEDE6' }}
            contentFit="contain"
          />

          <View className="gap-[7px]">
            <Text variant="label">Title</Text>
            <Input
              value={title}
              onChangeText={setTitle}
              placeholder="Sunset from the rooftop"
              autoFocus={!photo.title}
              returnKeyType="done"
              onSubmitEditing={save}
            />
          </View>

          <View className="flex-row items-center justify-between gap-3">
            <View className="flex-1 gap-[3px]">
              <Text variant="monoSm">
                {formatDayLabel(toISODate(photo.takenAt)).toUpperCase()} · {clockOf(photo.takenAt)}
              </Text>
              <Text variant="bodySm" className="text-muted-foreground" numberOfLines={1}>
                {photo.locationLabel ?? (located ? 'Location saved' : 'No location')}
              </Text>
            </View>
            {located ? (
              <Button variant="outline" size="chip" onPress={openMap}>
                <Text className="text-[13px]">Open in Maps</Text>
              </Button>
            ) : null}
          </View>

          <Button size="block" onPress={save}>
            <Text>Save</Text>
          </Button>
          <Pressable
            onPress={() => {
              removePhoto(photo.id);
              onClose();
            }}
            accessibilityRole="button"
            className="items-center py-1 active:opacity-60"
          >
            <Text className="font-body-medium text-owed-strong text-[14px]">Remove from this place</Text>
            <Text variant="caption">{`It stays in your ${ALBUM_NAME} album.`}</Text>
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
    </Pressable>
  );
}
