import { Pressable } from 'react-native';

import { staticMapUrl } from '@/api/places/places';
import { PhotoFrame } from '@/components/atoms/photo-frame';
import { useT } from '@/lib/i18n';
import { useIsDark } from '@/theme';

/** A picture of the map around a pinned place. Tapping it opens the place in Maps. */
export function PlaceMap({ lat, lng, onPress }: { lat: number; lng: number; onPress: () => void }) {
  const t = useT();
  const uri = staticMapUrl(lat, lng, { width: 600, height: 300, isDark: useIsDark() });
  if (!uri) return null;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={t('Open in Maps')}
      className="active:opacity-90"
    >
      {/* Each load of this picture is billed, so it is kept on disk and only
          fetched again if the pin moves (the URL changes). */}
      <PhotoFrame source={{ uri }} cachePolicy="disk" ratio={2} />
    </Pressable>
  );
}
