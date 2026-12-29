import { Image, type ImageProps } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Bone, Skeleton } from '@/components/atoms/skeleton';
import { useColors } from '@/theme';
import { RADIUS } from '@/theme/tokens';

/** A photo with round corners, and a skeleton while it loads. Give it a `ratio` (width / height) or a `height`. */
export function PhotoFrame({
  source,
  ratio,
  height,
  radius = 'lg',
  contentFit = 'cover',
  ...props
}: Omit<ImageProps, 'style' | 'onLoad' | 'onError'> & {
  ratio?: number;
  height?: number;
  radius?: keyof typeof RADIUS;
}) {
  const colors = useColors();
  // It shows, or it could not load: then the frame stays grey.
  const [done, setDone] = useState(false);
  return (
    <View
      style={{
        width: '100%',
        aspectRatio: ratio,
        height,
        borderRadius: RADIUS[radius],
        overflow: 'hidden',
        backgroundColor: colors.well,
      }}
    >
      {source && !done ? (
        <Skeleton style={StyleSheet.absoluteFill}>
          <Bone className="flex-1 rounded-none" />
        </Skeleton>
      ) : null}
      <Image
        source={source}
        contentFit={contentFit}
        style={{ flex: 1 }}
        onLoad={() => setDone(true)}
        onError={() => setDone(true)}
        {...props}
      />
    </View>
  );
}
