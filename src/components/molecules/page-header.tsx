import { router, type Href } from 'expo-router';
import { View } from 'react-native';

import { BackButton } from '@/components/atoms/back-button';
import { Text } from '@/components/atoms/text';
import { TextButton } from '@/components/atoms/text-button';

/** The top of a page you came to: a back button and its name. */
export function PageHeader({ title, subtitle, fallback }: { title: string; subtitle?: string; fallback: Href }) {
  return (
    <View className="flex-row items-center gap-3 px-5 pb-3 pt-2">
      <BackButton fallback={fallback} />
      <View className="flex-1 gap-0.5">
        <Text variant="h3">{title}</Text>
        {subtitle ? (
          <Text variant="caption" numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

/** The top of a form: a big title, and a word to leave it. */
export function FormHeader({ title, leave }: { title: string; leave: string }) {
  return (
    <View className="flex-row items-center justify-between gap-3">
      <Text variant="page" className="shrink">
        {title}
      </Text>
      <TextButton className="text-muted-foreground" onPress={() => router.back()}>
        {leave}
      </TextButton>
    </View>
  );
}
