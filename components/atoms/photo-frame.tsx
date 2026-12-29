import { Image, type ImageProps } from 'expo-image';

import { useColors } from '@/theme';
import { RADIUS } from '@/theme/tokens';

/** A photo with round corners, grey while it loads. Give it a `ratio` (width / height) or a `height`. */
export function PhotoFrame({
  ratio,
  height,
  radius = 'lg',
  contentFit = 'cover',
  ...props
}: Omit<ImageProps, 'style'> & { ratio?: number; height?: number; radius?: keyof typeof RADIUS }) {
  const colors = useColors();
  return (
    <Image
      contentFit={contentFit}
      style={{ width: '100%', aspectRatio: ratio, height, borderRadius: RADIUS[radius], backgroundColor: colors.well }}
      {...props}
    />
  );
}
