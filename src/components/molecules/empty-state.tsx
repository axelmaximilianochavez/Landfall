import type { ReactNode } from 'react';
import { View } from 'react-native';

import { LandfallLogo } from '@/components/atoms/landfall-logo';
import { Text } from '@/components/atoms/text';

/** In place of a list with nothing in it: what is missing, and a button to start. */
export function EmptyState({
  title,
  message,
  logo,
  children,
}: {
  title: string;
  message?: string;
  /** A pale Landfall logo on top. */
  logo?: boolean;
  /** The buttons. */
  children?: ReactNode;
}) {
  return (
    <View className="bg-card items-center gap-3 rounded-lg px-6 py-8.5">
      {logo ? (
        <View className="opacity-35">
          <LandfallLogo size={40} />
        </View>
      ) : null}
      <Text variant="title" className="text-center">
        {title}
      </Text>
      {message ? (
        <Text variant="muted" className="max-w-notice text-center">
          {message}
        </Text>
      ) : null}
      {children}
    </View>
  );
}
