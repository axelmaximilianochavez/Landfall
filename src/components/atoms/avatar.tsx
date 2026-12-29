import { Image } from 'expo-image';
import { useState } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';

import { Text } from '@/components/atoms/text';
import { initialOf } from '@/lib/person';
import { cn } from '@/lib/utils';
import { AVATAR } from '@/theme/tokens';

/** Person chip colours from the design canvas: ink, transit, stay, then repeat. */
const COLORS = ['bg-primary', 'bg-transit', 'bg-stay'] as const;

export type AvatarSize = keyof typeof AVATAR;

/** Small circles need a bigger letter, to stay readable: 11 in a circle of 24, 19 in one of 52. */
const letterSize = (circle: number) => Math.round(circle * 0.28 + 4.3);

/**
 * One person: their photo, or their first letter in their colour when there is
 * no photo or it cannot load. `index` is their place in the event's people.
 * For someone on an event use PersonAvatar (components/molecules/person-avatar.tsx).
 */
export function Avatar({
  index,
  name,
  photo,
  size = 'md',
  className,
  textClassName,
  style,
}: {
  index: number;
  name: string;
  photo?: string | null;
  size?: AvatarSize;
  /** These two are for another look, like a grey invite. */
  className?: string;
  textClassName?: string;
  style?: StyleProp<ViewStyle>;
}) {
  // Remember which photo failed, so a new photo gets its own try.
  const [failedPhoto, setFailedPhoto] = useState<string | null>(null);
  const circle = AVATAR[size];
  const color = COLORS[index % COLORS.length];

  return (
    <View
      style={[{ width: circle, height: circle }, style]}
      className={cn('items-center justify-center overflow-hidden rounded-full', color, className)}
    >
      {photo && photo !== failedPhoto ? (
        <Image
          source={{ uri: photo }}
          cachePolicy="disk"
          contentFit="cover"
          style={{ width: '100%', height: '100%' }}
          onError={() => setFailedPhoto(photo)}
          accessibilityIgnoresInvertColors
        />
      ) : (
        <Text
          className={cn(
            'font-body-semibold',
            color === 'bg-primary' ? 'text-primary-foreground' : 'text-white',
            textClassName
          )}
          style={{ fontSize: letterSize(circle) }}
        >
          {initialOf(name)}
        </Text>
      )}
    </View>
  );
}

/**
 * Overlapping avatars, as on the event card (design canvas 1c).
 * `ringClassName` should match the surface behind it so the ring reads as a cut-out.
 */
export function AvatarStack({
  people,
  size = 'md',
  ringClassName = 'border-card',
}: {
  people: { displayName: string; avatarUri?: string | null }[];
  size?: AvatarSize;
  ringClassName?: string;
}) {
  return (
    <View className="flex-row">
      {people.map((person, index) => (
        <Avatar
          key={`${person.displayName}-${index}`}
          index={index}
          name={person.displayName}
          photo={person.avatarUri}
          size={size}
          className={cn('border-2', ringClassName)}
          style={{ marginLeft: index === 0 ? 0 : -(AVATAR[size] * 0.28) }}
        />
      ))}
    </View>
  );
}
