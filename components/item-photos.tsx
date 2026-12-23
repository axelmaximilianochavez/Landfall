import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useState } from 'react';
import { Linking, Pressable, View } from 'react-native';

import { AddPhoto } from '@/components/add-photo';
import { PhotoSheet } from '@/components/photo-sheet';
import { SaveChangesDialog } from '@/components/trip-confirm';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { addPhoto, removePhoto, setPhotoFile, updatePhotoTitle, useItemPhotos } from '@/db/queries/photos';
import type { ItemKind, Person, Photo } from '@/db/schema';
import { toISODate } from '@/lib/date';
import { useT } from '@/lib/i18n';
import { dropPhoto, keepPhoto, type CapturedPhoto } from '@/lib/photo-capture';
import { MORE_PHOTOS_TIP, photoLimitNote } from '@/lib/photo-limit';
import { usePhotoSource } from '@/lib/photo-source';
import { mapsUrlFor } from '@/lib/places';
import { useColors } from '@/lib/theme';
import { formatDayLabel } from '@/lib/timeline';
import { friendsOn } from '@/lib/trip-friends';


/**
 * Photos of a stay or a place, or of the event itself (no item): the shots in a grid, and buttons to add one
 * while there is room (lib/photo-limit.ts).
 * A photo taken here lives in the phone's Landfall album, with a copy in the
 * cloud for the friends on the trip; see db/schema/photos.ts.
 */
export function ItemPhotos({
  tripId,
  itemId,
  kind,
  people,
}: {
  tripId: string;
  itemId: string | null;
  kind: ItemKind | null;
  people: Person[];
}) {
  const t = useT();
  const { photos } = useItemPhotos(tripId, itemId);
  // The photo open in the sheet. A fresh one opens straight away, for a title.
  const [openId, setOpenId] = useState<string | null>(null);
  const open = photos.find((photo) => photo.id === openId);

  const add = async (photo: CapturedPhoto) => {
    const uri = await keepPhoto(photo.uri);
    setOpenId(addPhoto({ tripId, itemId, ...photo, uri }));
  };

  const fullNote = photoLimitNote(t, kind, photos.length);

  return (
    <View className="gap-3">
      {/* The event's own photos have a title above them already. */}
      {itemId ? (
        <Text variant="monoSm">
          {t('PHOTOS')}
          {photos.length ? ` · ${photos.length}` : ''}
        </Text>
      ) : null}

      {photos.length ? (
        <View className="flex-row flex-wrap justify-between gap-y-4">
          {photos.map((photo) => (
            <PhotoTile key={photo.id} photo={photo} onPress={() => setOpenId(photo.id)} />
          ))}
        </View>
      ) : (
        <Text variant="bodySm" className="text-muted-foreground">
          {t('Nothing yet. Everyone in the event sees the photos you add here.')}
        </Text>
      )}

      {fullNote ? (
        <View className="gap-1">
          <Text variant="caption">{fullNote}</Text>
          <Text variant="caption">{t(MORE_PHOTOS_TIP)}</Text>
        </View>
      ) : (
        <AddPhoto onAdd={add} />
      )}

      {/* Keyed by photo, so the title field starts from that photo's title. */}
      {open ? (
        <ItemPhotoSheet key={open.id} photo={open} people={people} onClose={() => setOpenId(null)} />
      ) : null}
    </View>
  );
}

function PhotoTile({ photo, onPress }: { photo: Photo; onPress: () => void }) {
  const t = useT();
  const colors = useColors();
  const source = usePhotoSource(photo);
  return (
    <Pressable onPress={onPress} accessibilityRole="button" className="w-[48%] gap-[6px] active:opacity-80">
      <Image
        source={source}
        style={{ width: '100%', aspectRatio: 1, borderRadius: 12, backgroundColor: colors.well }}
        contentFit="cover"
        recyclingKey={photo.id}
      />
      <Text variant="body" className="font-body-medium" numberOfLines={1}>
        {photo.title || t('Untitled')}
      </Text>
      {photo.locationLabel ? (
        <View className="flex-row items-center gap-1">
          <MaterialCommunityIcons name="map-marker-outline" size={13} color={colors.subtle} />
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

/** A stay or place photo, opened: with its title, where and when. */
function ItemPhotoSheet({ photo, people, onClose }: { photo: Photo; people: Person[]; onClose: () => void }) {
  const t = useT();
  const [title, setTitle] = useState(photo.title ?? '');
  const [asking, setAsking] = useState(false);
  const located = photo.lat != null && photo.lng != null;
  const next = title.trim() || null;

  const save = () => {
    if (next !== photo.title) updatePhotoTitle(photo.id, next);
    onClose();
  };
  // A first title is new. Changing one that friends already see asks first.
  const done = () => {
    if (photo.title && next !== photo.title && friendsOn(people).length) setAsking(true);
    else save();
  };

  const openMap = () => {
    if (photo.lat == null || photo.lng == null) return;
    Linking.openURL(mapsUrlFor({ name: photo.title ?? t('Photo'), lat: photo.lat, lng: photo.lng })).catch(
      () => {}
    );
  };

  return (
    <PhotoSheet
      photo={photo}
      people={people}
      onSaved={(uri) => setPhotoFile('photos', photo.id, uri)}
      onRemove={() => {
        removePhoto(photo.id);
        dropPhoto(photo.uri);
        onClose();
      }}
      onClose={onClose}
      onDone={done}
    >
      <View className="gap-[7px]">
        <Text variant="label">{t('Title · optional')}</Text>
        <Input
          value={title}
          onChangeText={setTitle}
          placeholder={t('Sunset from the rooftop')}
          returnKeyType="done"
          onSubmitEditing={done}
        />
      </View>

      <View className="flex-row items-center justify-between gap-3">
        <View className="flex-1 gap-[3px]">
          <Text variant="monoSm">
            {formatDayLabel(t, toISODate(photo.takenAt))} · {clockOf(photo.takenAt)}
          </Text>
          <Text variant="bodySm" className="text-muted-foreground" numberOfLines={1}>
            {photo.locationLabel ?? (located ? t('Location saved') : t('No location'))}
          </Text>
        </View>
        {located ? (
          <Button variant="outline" size="chip" onPress={openMap}>
            <Text className="text-[13px]">{t('Open in Maps')}</Text>
          </Button>
        ) : null}
      </View>

      <SaveChangesDialog
        visible={asking}
        name={photo.title ?? t('this photo')}
        people={people}
        onCancel={() => setAsking(false)}
        onConfirm={save}
      />
    </PhotoSheet>
  );
}
