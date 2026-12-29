import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Button } from '@/components/atoms/button';
import { Icon } from '@/components/atoms/icon';
import { PhotoFrame } from '@/components/atoms/photo-frame';
import { Text } from '@/components/atoms/text';
import { TextField } from '@/components/molecules/field';
import { AddPhoto } from '@/components/organisms/photo/add-photo';
import { PhotoSheet } from '@/components/organisms/photo/photo-sheet';
import { SaveChangesDialog } from '@/components/organisms/trip/trip-confirm';
import { addPhoto, removePhoto, setPhotoFile, updatePhotoTitle, useItemPhotos } from '@/db/queries/photos';
import type { ItemKind, Person, Photo } from '@/db/schema';
import { formatClock, toISODate } from '@/lib/date';
import { useT } from '@/lib/i18n';
import { openPlace } from '@/lib/open-link';
import { dropPhoto, keepPhoto, type CapturedPhoto } from '@/lib/photo-capture';
import { MORE_PHOTOS_TIP, photoLimitNote } from '@/lib/photo-limit';
import { usePhotoSource } from '@/lib/photo-source';
import { trySave } from '@/lib/save';
import { formatDayLabel } from '@/lib/timeline';
import { friendsOn } from '@/lib/trip-friends';

/**
 * Photos of a stay or a place, or of the event itself (no item): the shots in
 * a grid, and buttons to add one while there is room (lib/photo-limit.ts).
 * A photo taken here lives in the phone's Landfall album, with a copy in the
 * cloud for the friends on the event; see db/schema/photos.ts.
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
        <Text variant="eyebrow">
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
        <Text variant="muted">{t('Nothing yet. Everyone in the event sees the photos you add here.')}</Text>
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
  const source = usePhotoSource(photo);
  return (
    <Pressable onPress={onPress} accessibilityRole="button" className="w-half gap-1.5 active:opacity-80">
      <PhotoFrame source={source} ratio={1} radius="md" recyclingKey={photo.id} />
      <Text variant="body" className="font-body-medium" numberOfLines={1}>
        {photo.title || t('Untitled')}
      </Text>
      {photo.locationLabel ? (
        <View className="flex-row items-center gap-1">
          <Icon name="map-marker-outline" size="sm" color="subtle" />
          <Text variant="caption" numberOfLines={1} className="flex-1">
            {photo.locationLabel}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}

/** A stay or place photo, opened: with its title, where and when. */
function ItemPhotoSheet({ photo, people, onClose }: { photo: Photo; people: Person[]; onClose: () => void }) {
  const t = useT();
  const [title, setTitle] = useState(photo.title ?? '');
  const [asking, setAsking] = useState(false);
  const { lat, lng } = photo;
  const located = lat != null && lng != null;
  const next = title.trim() || null;

  const save = () => {
    setAsking(false);
    if (next === photo.title || trySave(() => updatePhotoTitle(photo.id, next))) onClose();
  };
  // A first title is new. Changing one that friends already see asks first.
  const done = () => {
    if (photo.title && next !== photo.title && friendsOn(people).length) setAsking(true);
    else save();
  };

  return (
    <PhotoSheet
      photo={photo}
      people={people}
      onSaved={(uri) => trySave(() => setPhotoFile('photos', photo.id, uri))}
      onRemove={() => {
        if (trySave(() => removePhoto(photo.id))) dropPhoto(photo.uri);
        onClose();
      }}
      onClose={onClose}
      onDone={done}
    >
      <TextField
        label={t('Title · optional')}
        value={title}
        onChangeText={setTitle}
        placeholder={t('Sunset from the rooftop')}
        returnKeyType="done"
        onSubmitEditing={done}
      />

      <View className="flex-row items-center justify-between gap-3">
        <View className="flex-1 gap-0.75">
          <Text variant="eyebrow">
            {formatDayLabel(t, toISODate(photo.takenAt))} · {formatClock(photo.takenAt)}
          </Text>
          <Text variant="muted" numberOfLines={1}>
            {photo.locationLabel ?? (located ? t('Location saved') : t('No location'))}
          </Text>
        </View>
        {located ? (
          <Button
            variant="outline"
            size="chip"
            onPress={() => openPlace({ name: photo.title ?? t('Photo'), lat, lng })}
          >
            <Text>{t('Open in Maps')}</Text>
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
