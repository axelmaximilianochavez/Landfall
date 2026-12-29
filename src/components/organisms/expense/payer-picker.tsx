import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Text } from '@/components/atoms/text';
import { ListCard } from '@/components/molecules/list-card';
import { ValueButton } from '@/components/molecules/value-button';
import type { Person } from '@/db/schema';
import { useT } from '@/lib/i18n';
import { nameOrYou } from '@/lib/person';

/** Who paid. Tap it to pick someone else. */
export function PayerPicker({
  people,
  payer,
  onPick,
}: {
  people: Person[];
  payer: Person | undefined;
  onPick: (personId: string) => void;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  return (
    <View className="gap-2">
      <ValueButton
        label={t('Paid by')}
        value={payer ? nameOrYou(t, payer) : '—'}
        onPress={() => setOpen((isOpen) => !isOpen)}
      />
      {open ? (
        <ListCard>
          {people.map((person) => (
            <Pressable
              key={person.id}
              onPress={() => {
                onPick(person.id);
                setOpen(false);
              }}
              accessibilityRole="button"
              className="flex-row items-center justify-between px-4 py-3.25 active:opacity-70"
            >
              <Text variant="body">{nameOrYou(t, person)}</Text>
              {person.id === payer?.id ? <Text variant="eyebrow">{t('PAID')}</Text> : null}
            </Pressable>
          ))}
        </ListCard>
      ) : null}
    </View>
  );
}
