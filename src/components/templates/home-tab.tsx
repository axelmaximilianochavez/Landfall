import type { ReactNode } from 'react';
import { KeyboardAvoidingView, ScrollView } from 'react-native';

import { Text } from '@/components/atoms/text';

/**
 * A tab of the home screen: its name, big, and what is in it.
 *
 * Android draws edge to edge, so the keyboard covers the screen instead of
 * shrinking it. The padding keeps the fields in reach.
 */
export function HomeTabPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <KeyboardAvoidingView className="flex-1" behavior="padding">
      <ScrollView contentContainerClassName="gap-5.5 px-5 pb-7 pt-6" keyboardShouldPersistTaps="handled">
        <Text variant="display">{title}</Text>
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
