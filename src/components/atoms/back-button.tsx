import { router, type Href } from 'expo-router';

import { IconButton } from '@/components/atoms/icon-button';
import { LineIcon } from '@/components/atoms/line-icon';
import { useT } from '@/lib/i18n';
import { useColors } from '@/theme';
import { ICON } from '@/theme/tokens';

/** Round back button. With nothing to go back to, it opens `fallback`. */
export function BackButton({
  fallback,
  color,
  className,
}: {
  fallback: Href;
  color?: string;
  className?: string;
}) {
  const t = useT();
  const colors = useColors();
  return (
    <IconButton
      label={t('Back')}
      onPress={() => (router.canGoBack() ? router.back() : router.replace(fallback))}
      className={className}
    >
      <LineIcon name="back" size={ICON.lg} width={2.2} color={color ?? colors.foreground} />
    </IconButton>
  );
}
