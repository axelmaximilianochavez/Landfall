import { Image } from 'expo-image';
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { Button } from '@/components/atoms/button';
import { Icon } from '@/components/atoms/icon';
import { PhotoFrame } from '@/components/atoms/photo-frame';
import { Text } from '@/components/atoms/text';
import { Sheet } from '@/components/molecules/sheet';
import { PhotoButton, PhotoProblemNote } from '@/components/organisms/photo/add-photo';
import { RemovePhotoDialog } from '@/components/organisms/trip/trip-confirm';
import type { Person } from '@/db/schema';
import { useT } from '@/lib/i18n';
import { savePhotoToPhone, type PhotoProblem } from '@/lib/photo-capture';
import { usePhotoSource } from '@/lib/photo-source';
import { isOnPhone } from '@/lib/photo-storage';

/**
 * One photo, opened: the same for a place, a stay and an expense. Tap it for
 * the full screen. A friend's photo can be saved to this phone, and anyone on
 * the event can remove it, after a warning. `children` go under the picture.
 */
export function PhotoSheet({
  photo,
  people,
  onSaved,
  onRemove,
  onClose,
  onDone = onClose,
  children,
}: {
  photo: { uri: string | null; storagePath: string | null };
  people: Person[];
  /** The photo is now on this phone, at this address. */
  onSaved: (uri: string) => void;
  onRemove: () => void;
  onClose: () => void;
  onDone?: () => void;
  children?: ReactNode;
}) {
  const t = useT();
  const source = usePhotoSource(photo);
  const onThisPhone = !!photo.uri && isOnPhone(photo.uri);
  const [full, setFull] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<PhotoProblem | null>(null);
  const { width, height } = useWindowDimensions();

  const save = async () => {
    if (!source) return;
    setSaving(true);
    setProblem(null);
    const result = await savePhotoToPhone(source);
    setSaving(false);
    if (result.ok) onSaved(result.uri);
    else setProblem(result.reason);
  };

  return (
    <Sheet
      visible
      onClose={onClose}
      onBack={() => (full ? setFull(false) : onClose())}
      scrimClassName="bg-scrim/60"
      over={
        <>
          {full ? (
            <Pressable
              onPress={() => setFull(false)}
              accessibilityLabel={t('Close the full screen')}
              style={StyleSheet.absoluteFill}
              className="bg-black"
            >
              <Image source={source} style={{ flex: 1 }} contentFit="contain" />
            </Pressable>
          ) : null}

          <RemovePhotoDialog
            visible={removing}
            people={people}
            onCancel={() => setRemoving(false)}
            onConfirm={() => {
              setRemoving(false);
              onRemove();
            }}
          />
        </>
      }
    >
      <Pressable
        onPress={() => setFull(true)}
        accessibilityRole="imagebutton"
        accessibilityLabel={t('See the photo full screen')}
        className="active:opacity-90"
      >
        <PhotoFrame source={source} height={Math.min(width * 0.75, height * 0.36)} contentFit="contain" />
      </Pressable>

      {children}

      <View className="gap-2">
        <View className="flex-row flex-wrap items-center justify-between gap-2">
          {onThisPhone ? (
            <View className="flex-row items-center gap-1.5">
              <Icon name="check-circle-outline" size="md" color="subtle" />
              <Text variant="caption">{t('Saved on this phone')}</Text>
            </View>
          ) : (
            <PhotoButton
              icon="download-outline"
              label={saving ? t('Saving…') : t('Save to my phone')}
              onPress={save}
              disabled={saving || !source}
            />
          )}
          <PhotoButton
            icon="trash-can-outline"
            label={t('Remove photo')}
            destructive
            onPress={() => setRemoving(true)}
          />
        </View>
        <PhotoProblemNote problem={problem} />
      </View>

      <Button size="block" onPress={onDone}>
        <Text>{t('Done')}</Text>
      </Button>
    </Sheet>
  );
}
