import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { Linking, Pressable, View } from 'react-native';

import { Button } from '@/components/atoms/button';
import { Text } from '@/components/atoms/text';
import { TextButton } from '@/components/atoms/text-button';
import { Polaroids } from '@/components/organisms/trip/polaroids';
import { TripConfirm } from '@/components/organisms/trip/trip-confirm';
import { setTripAlbum, type TripWithPeople } from '@/db/queries/trips';
import { albumLink } from '@/lib/album';
import { haptics } from '@/lib/haptics';
import { useT } from '@/lib/i18n';
import { trySave } from '@/lib/save';

/** The group's Google Photos album: one link, the same for everyone on the event. */
export function AlbumCard({ trip }: { trip: TripWithPeople }) {
  const t = useT();
  const link = albumLink(trip.albumUrl);
  const [problem, setProblem] = useState<string | null>(null);
  const [removing, setRemoving] = useState(false);

  const paste = async () => {
    const copied = albumLink(await Clipboard.getStringAsync().catch(() => ''));
    if (!copied) {
      setProblem(t('No album link copied yet. In Google Photos, open the album, share it and copy its link.'));
      return;
    }
    setProblem(null);
    if (trySave(() => setTripAlbum(trip.id, copied))) haptics.done();
  };

  const open = (url: string) => {
    Linking.openURL(url).catch(() => setProblem(t("Couldn't open Google Photos.")));
  };

  return (
    <View className="bg-card overflow-hidden rounded-3xl">
      <Pressable disabled={!link} onPress={() => link && open(link)} accessible={false} className="bg-paper">
        <Polaroids spread={!!link} />
      </Pressable>

      <View className="gap-4 p-5">
        <View className="gap-1.25">
          <Text variant="h3">{link ? t('Our album') : t('One album for everyone')}</Text>
          <Text variant="muted">
            {link
              ? t('Everyone in the event can open it here.')
              : t('Make a shared album in Google Photos and paste its link here. Turn on Collaborate there, so friends can add pictures too.')}
          </Text>
        </View>

        {link ? (
          <View className="items-center gap-3">
            <Button size="block" icon="image-multiple-outline" onPress={() => open(link)}>
              <Text>{t('Open album')}</Text>
            </Button>
            {trip.lockedAt ? null : (
              <TextButton variant="caption" onPress={() => setRemoving(true)}>
                {t('Remove link')}
              </TextButton>
            )}
          </View>
        ) : (
          <View className="flex-row gap-2.5">
            <Button size="half" icon="link-plus" onPress={paste}>
              <Text>{t('Paste link')}</Text>
            </Button>
            <Button size="half" variant="outline" onPress={() => open('https://photos.google.com/')}>
              <Text>{t('Google Photos')}</Text>
            </Button>
          </View>
        )}
        {problem ? <Text variant="error">{problem}</Text> : null}
      </View>

      <TripConfirm
        visible={removing}
        people={trip.people}
        title={t('Remove the album link?')}
        message={t('The album and its pictures stay in Google Photos.')}
        confirmLabel={t('Remove link')}
        onCancel={() => setRemoving(false)}
        onConfirm={() => {
          trySave(() => setTripAlbum(trip.id, null));
          setRemoving(false);
        }}
      />
    </View>
  );
}
