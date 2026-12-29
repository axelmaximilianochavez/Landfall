import type { ReactNode } from 'react';
import { View } from 'react-native';

import { Text } from '@/components/atoms/text';

/** A small title above a group of things, with a line of help if it needs one. */
export function Section({
  title,
  caption,
  big,
  right,
  children,
}: {
  title: string;
  caption?: string;
  /** A part of a page, not a field of a form. */
  big?: boolean;
  /** At the end of the title's line. */
  right?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <View className={big ? 'gap-3' : 'gap-2.25'}>
      <View className="flex-row items-center justify-between gap-3">
        <View className="shrink gap-0.75">
          <Text variant={big ? 'h2' : 'label'}>{title}</Text>
          {caption ? <Text variant="caption">{caption}</Text> : null}
        </View>
        {right}
      </View>
      {children}
    </View>
  );
}
