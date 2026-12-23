import { Image } from 'expo-image';
import { useState } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';

import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';

/** Person chip colours from the design canvas: ink, transit, stay, then repeat. */
const COLORS = ['bg-primary', 'bg-transit', 'bg-stay'] as const;

function personColor(index: number) {
  return COLORS[index % COLORS.length];
}

export function initialOf(name: string) {
  return (name.trim()[0] ?? '?').toUpperCase();
}

/**
 * One person: their photo, or their initial in their colour when there is no
 * photo or it cannot load. `index` is their place in the trip's people list.
 * `className` and `textClassName` override the defaults (e.g. a grey invite).
 */
export function PersonAvatar({
  index,
  initial,
  photo,
  size = 32,
  fontSize = size * 0.4,
  className,
  textClassName,
  style,
}: {
  index: number;
  initial: string;
  photo?: string | null;
  size?: number;
  fontSize?: number;
  className?: string;
  textClassName?: string;
  style?: StyleProp<ViewStyle>;
}) {
  // Remember which photo failed, so a new photo gets its own try.
  const [failedPhoto, setFailedPhoto] = useState<string | null>(null);
  const showPhoto = !!photo && photo !== failedPhoto;

  return (
    <View
      style={[{ width: size, height: size }, style]}
      className={cn(
        'items-center justify-center overflow-hidden rounded-full',
        personColor(index),
        className
      )}
    >
      {showPhoto ? (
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
            personColor(index) === 'bg-primary' ? 'text-primary-foreground' : 'text-white',
            textClassName
          )}
          style={{ fontSize }}
        >
          {initial}
        </Text>
      )}
    </View>
  );
}

/**
 * Overlapping avatars, as on the trip card (design canvas 1c).
 * `ringClassName` should match the surface behind it so the ring reads as a cut-out.
 */
export function AvatarStack({
  people,
  size = 32,
  ringClassName = 'border-card',
}: {
  people: { name: string; photo?: string | null }[];
  size?: number;
  ringClassName?: string;
}) {
  return (
    <View className="flex-row">
      {people.map((person, i) => (
        <PersonAvatar
          key={`${person.name}-${i}`}
          index={i}
          initial={initialOf(person.name)}
          photo={person.photo}
          size={size}
          fontSize={size * 0.375}
          className={cn('border-2', ringClassName)}
          style={{ marginLeft: i === 0 ? 0 : -(size * 0.28) }}
        />
      ))}
    </View>
  );
}
