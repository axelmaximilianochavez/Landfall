import { Pressable, View } from 'react-native';

import { Text } from '@/components/atoms/text';
import { ListCard } from '@/components/molecules/list-card';
import { cn } from '@/lib/utils';

export type Detail = {
  label: string;
  value?: string | null;
  /** Makes it a link, with a › at the end. */
  onPress?: () => void;
};

/** A card of facts, one per line. The ones without a value are left out. */
export function DetailList({ details }: { details: Detail[] }) {
  return (
    <ListCard>
      {details.map((detail) => (detail.value ? <DetailRow key={detail.label} {...detail} /> : null))}
    </ListCard>
  );
}

function DetailRow({ label, value, onPress }: Detail) {
  const Box = onPress ? Pressable : View;
  return (
    <Box
      onPress={onPress}
      accessibilityRole={onPress ? 'link' : undefined}
      className={cn('flex-row items-center justify-between gap-4 px-4 py-3.75', onPress && 'active:opacity-70')}
    >
      <Text variant="body" className="text-muted-foreground">
        {label}
      </Text>
      <Text variant="body" className="font-body-medium flex-1 text-right" numberOfLines={2}>
        {value}
        {onPress ? '  ›' : ''}
      </Text>
    </Box>
  );
}
