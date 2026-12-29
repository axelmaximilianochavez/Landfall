import { Pressable } from 'react-native';

import { Text } from '@/components/atoms/text';
import { useT } from '@/lib/i18n';

/** Says what could not load. Tap it to try again. */
export function TryAgain({ problem, onPress }: { problem: string; onPress: () => void }) {
  const t = useT();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" className="active:opacity-60">
      <Text variant="muted">
        {problem} {t('Tap to try again.')}
      </Text>
    </Pressable>
  );
}
