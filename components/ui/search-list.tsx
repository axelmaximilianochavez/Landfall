import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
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
      <ScrollView className="max-h-[264px]" nestedScrollEnabled keyboardShouldPersistTaps="handled">
        {shown.map((item, index) => {
          const on = item.key === selected;
          return (
            <Pressable
              key={item.key}
              onPress={() => onPick(item.key)}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              className={cn(
                'flex-row items-center gap-3 px-2 py-[11px] active:opacity-70',
                index > 0 && 'border-border border-t',
                on && 'bg-well'
              )}
            >
              <Text variant="mono" className={cn('w-[38px] text-[13px]', leadClassName)}>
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
        })}
        {shown.length === 0 ? (
          <Text variant="caption" className="py-3 text-center">
            {noMatch(query.trim())}
          </Text>
        ) : null}
      </ScrollView>
    </View>
  );
}
