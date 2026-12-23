import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { useEffect, useState, type ReactNode } from 'react';
import { Linking, Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { TripConfirm } from '@/components/trip-confirm';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { setTripAlbum, type TripWithPeople } from '@/db/queries/trips';
import { albumLink } from '@/lib/album';
import { useT } from '@/lib/i18n';
import { light } from '@/lib/palette';
import { useColors } from '@/lib/theme';

/** The group's Google Photos album: one link, the same for everyone on the trip. */
export function AlbumCard({ trip }: { trip: TripWithPeople }) {
  const t = useT();
  const colors = useColors();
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
    setTripAlbum(trip.id, copied);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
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
        <View className="gap-[5px]">
          <Text variant="h3">{link ? t('Our album') : t('One album for everyone')}</Text>
          <Text variant="bodySm" className="text-muted-foreground">
            {link
              ? t('Everyone in the event can open it here.')
              : t('Make a shared album in Google Photos and paste its link here. Turn on Collaborate there, so friends can add pictures too.')}
          </Text>
        </View>

        {link ? (
          <View className="gap-3">
            <Button size="block" onPress={() => open(link)}>
              <MaterialCommunityIcons name="image-multiple-outline" size={19} color={colors.primaryForeground} />
              <Text>{t('Open album')}</Text>
            </Button>
            {trip.lockedAt ? null : (
              <Pressable
                onPress={() => setRemoving(true)}
                hitSlop={8}
                accessibilityRole="button"
                className="self-center active:opacity-60"
              >
                <Text variant="caption">{t('Remove link')}</Text>
              </Pressable>
            )}
          </View>
        ) : (
          <View className="flex-row gap-[10px]">
            <Button size="none" className="flex-1 py-[14px]" onPress={paste}>
              <MaterialCommunityIcons name="link-plus" size={18} color={colors.primaryForeground} />
              <Text className="text-[14px]">{t('Paste link')}</Text>
            </Button>
            <Button
              variant="outline"
              size="none"
              className="flex-1 py-[14px]"
              onPress={() => open('https://photos.google.com/')}
            >
              <Text className="text-[14px]">{t('Google Photos')}</Text>
            </Button>
          </View>
        )}
        {problem ? (
          <Text variant="bodySm" className="text-owed-strong">
            {problem}
          </Text>
        ) : null}
      </View>

      <TripConfirm
        visible={removing}
        people={trip.people}
        title={t('Remove the album link?')}
        message={t('The album and its pictures stay in Google Photos.')}
        confirmLabel={t('Remove link')}
        onCancel={() => setRemoving(false)}
        onConfirm={() => {
          setTripAlbum(trip.id, null);
          setRemoving(false);
        }}
      />
    </View>
  );
}

/** Three prints in a pile. They fan out once there is an album. */
function Polaroids({ spread }: { spread: boolean }) {
  return (
    <View className="h-[148px] items-center justify-center">
      <Polaroid spread={spread} side={-1}>
        <Rect width={72} height={64} fill={light.transitMuted} />
        <Circle cx={50} cy={20} r={9} fill={light.stay} />
        <Path d="M0 38H72V64H0Z" fill={light.transit} />
        <Path d="M8 48H26M36 54H60" stroke={light.card} strokeOpacity={0.6} strokeWidth={2} strokeLinecap="round" />
      </Polaroid>
      <Polaroid spread={spread} side={1}>
        <Rect width={72} height={64} fill={light.placeMuted} />
        <Circle cx={24} cy={30} r={11} fill={light.place} />
        <Path d="M0 50L22 30L38 46L54 24L72 44V64H0Z" fill={light.settledStrong} />
        <Path d="M54 24L47 33.5L54 31L60 34L61 31Z" fill={light.card} />
      </Polaroid>
      <Polaroid spread={spread} side={0}>
        <Rect width={72} height={64} fill={light.ink} />
        <Path d="M0 46H72" stroke={light.inkForeground} strokeWidth={2} />
        <Path d="M8 14C32 16 46 26 50 44" stroke={light.transit} strokeWidth={2.5} strokeLinecap="round" fill="none" />
        <Circle cx={50.5} cy={46} r={5.5} fill={light.place} />
      </Polaroid>
    </View>
  );
}

/** One print. A photo on paper, so it looks the same in both themes. */
function Polaroid({ spread, side, children }: { spread: boolean; side: -1 | 0 | 1; children: ReactNode }) {
  const reduceMotion = useReducedMotion();
  const fan = useSharedValue(0);

  useEffect(() => {
    const to = spread ? 1 : 0;
    fan.set(reduceMotion ? to : withDelay(250, withSpring(to, { damping: 11, stiffness: 120 })));
  }, [spread, reduceMotion, fan]);

  const moved = useAnimatedStyle(() => ({
    transform: [
      { translateX: side * (40 + 46 * fan.get()) },
      { translateY: Math.abs(side) * (2 + 6 * fan.get()) },
      { rotate: `${side * (10 + 4 * fan.get()) - (side === 0 ? 3 : 0)}deg` },
    ],
  }));

  return (
    <Animated.View
      style={[
        {
          position: 'absolute',
          padding: 6,
          paddingBottom: 18,
          borderRadius: 5,
          backgroundColor: light.card,
          shadowColor: light.scrim,
          shadowOpacity: 0.18,
          shadowRadius: 8,
          shadowOffset: { width: 0, height: 4 },
          elevation: 4,
        },
        moved,
      ]}
    >
      <Svg width={72} height={64} viewBox="0 0 72 64">
        {children}
      </Svg>
    </Animated.View>
  );
}
