import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { Input } from '@/components/atoms/input';
import { Text } from '@/components/atoms/text';
import { Divided } from '@/components/molecules/list-card';
import { cn } from '@/lib/utils';

export type SearchItem = {
  key: string;
  /** Short thing on the left: a code or a flag. */
  lead: string;
  label: string;
  /** Muted thing on the right: a symbol or a dial code. */
  trail?: string;
  /** Extra words the search matches, besides the label. */
  terms?: string;
};

/** A search box over a list you pick one row from. Used by the pickers. */
export function SearchList({
  items,
  selected,
  onPick,
  placeholder,
  noMatch,
  leadClassName,
}: {
  items: SearchItem[];
  selected: string;
  onPick: (key: string) => void;
  placeholder: string;
  /** The message when nothing is found: 'No currency matches …'. */
  noMatch: (query: string) => string;
  leadClassName?: string;
}) {
  const [query, setQuery] = useState('');

  const q = query.trim().toLowerCase();
  const shown = q
    ? items.filter((item) => `${item.label} ${item.terms ?? ''}`.toLowerCase().includes(q))
    : items;

  return (
    <View className="bg-card gap-2 overflow-hidden rounded-lg p-3">
      <Input
        value={query}
        onChangeText={setQuery}
        placeholder={placeholder}
        autoCapitalize="none"
        autoCorrect={false}
      />
      <ScrollView className="max-h-list" nestedScrollEnabled keyboardShouldPersistTaps="handled">
        <Divided>
          {shown.map((item) => (
            <SearchRow
              key={item.key}
              item={item}
              selected={item.key === selected}
              onPress={() => onPick(item.key)}
              leadClassName={leadClassName}
            />
          ))}
        </Divided>
        {shown.length === 0 ? (
          <Text variant="caption" className="py-3 text-center">
            {noMatch(query.trim())}
          </Text>
        ) : null}
      </ScrollView>
    </View>
  );
}

function SearchRow({
  item,
  selected,
  onPress,
  leadClassName,
}: {
  item: SearchItem;
  selected: boolean;
  onPress: () => void;
  leadClassName?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      className={cn('flex-row items-center gap-3 px-2 py-2.75 active:opacity-70', selected && 'bg-well')}
    >
      <Text variant="monoMd" className={cn('w-9.5', leadClassName)}>
        {item.lead}
      </Text>
      <Text variant="body" className="flex-1" numberOfLines={1}>
        {item.label}
      </Text>
      {item.trail ? (
        <Text variant="body" className="text-subtle">
          {item.trail}
        </Text>
      ) : null}
    </Pressable>
  );
}
