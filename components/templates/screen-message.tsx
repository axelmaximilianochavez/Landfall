import { router, type Href } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BackButton } from '@/components/atoms/back-button';
import { Text } from '@/components/atoms/text';
import { TextButton } from '@/components/atoms/text-button';
import { useT } from '@/lib/i18n';

/** In place of a screen that cannot be shown: why, or that it is still loading. */
export function ScreenMessage({
  message,
  fallback,
}: {
  /** Without one it is loading. */
  message?: string;
  /** For a page: a back button that goes here. A form says Cancel. */
  fallback?: Href;
}) {
  const t = useT();
  return (
    <SafeAreaView edges={['top']} className="bg-background flex-1 px-5 pt-4">
      <View className="self-start">
        {fallback ? (
          <BackButton fallback={fallback} />
        ) : (
          <TextButton className="text-muted-foreground" onPress={() => router.back()}>
            {t('Cancel')}
          </TextButton>
        )}
      </View>
      <View className="flex-1 items-center justify-center">
        {message ? (
          <Text variant="muted" className="text-center">
            {message}
          </Text>
        ) : (
          <ActivityIndicator />
        )}
      </View>
    </SafeAreaView>
  );
}
