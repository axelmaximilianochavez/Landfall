import { Children, type ReactNode } from 'react';
import { View } from 'react-native';

import { cn } from '@/lib/utils';

/** Its children with a thin line between them. */
export function Divided({ children }: { children: ReactNode }) {
  // toArray leaves out null and false, so a hidden row gets no line.
  return Children.toArray(children).map((child, index) => (
    <View key={index} className={cn(index > 0 && 'border-border border-t')}>
      {child}
    </View>
  ));
}

/** A white card of rows. */
export function ListCard({ children }: { children: ReactNode }) {
  return (
    <View className="bg-card overflow-hidden rounded-lg">
      <Divided>{children}</Divided>
    </View>
  );
}
