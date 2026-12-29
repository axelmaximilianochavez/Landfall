import { Pressable, View } from 'react-native';

import { Checkbox } from '@/components/atoms/checkbox';
import { Input } from '@/components/atoms/input';
import { Text } from '@/components/atoms/text';
import { ListCard } from '@/components/molecules/list-card';
import { PersonAvatar } from '@/components/molecules/person-avatar';
import { Section } from '@/components/molecules/section';
import { SegmentedControl } from '@/components/molecules/segmented-control';
import { zeroIn } from '@/components/organisms/expense/amount-card';
import type { Person } from '@/db/schema';
import type { ExpenseFormModel } from '@/hooks/use-expense-form';
import { currencySymbol } from '@/lib/currencies';
import type { SplitMode } from '@/lib/expense-form';
import { useT, type Label } from '@/lib/i18n';
import { formatMoney } from '@/lib/money';
import { nameOrYou } from '@/lib/person';

const SPLIT_OPTIONS: { value: SplitMode; label: Label }[] = [
  { value: 'equal', label: 'Equally' },
  { value: 'exact', label: 'Amounts' },
];

/** Who the expense is for, and how much of it is theirs. */
export function SplitCard({ people, form }: { people: Person[]; form: ExpenseFormModel }) {
  const t = useT();
  const { state, split } = form;
  const exact = state.splitMode === 'exact';
  return (
    <Section
      title={t('Covers')}
      right={
        <View className="w-switcher">
          <SegmentedControl options={SPLIT_OPTIONS} value={state.splitMode} onChange={form.changeSplitMode} />
        </View>
      }
    >
      <ListCard>
        {people.map((person, index) => {
          const covered = split.coveredIds.includes(person.id);
          const share = split.equalShares.find((other) => other.personId === person.id);
          return (
            <Pressable
              key={person.id}
              onPress={() => form.toggleCover(person.id)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: covered }}
              className="min-h-14.5 flex-row items-center gap-3 px-4 py-2.5 active:opacity-70"
            >
              <Checkbox checked={covered} />
              <PersonAvatar person={person} index={index} />
              <Text variant="body" className="flex-1" numberOfLines={1}>
                {nameOrYou(t, person)}
              </Text>
              {covered && exact ? (
                <ExactAmount
                  name={nameOrYou(t, person)}
                  currency={state.currency}
                  text={state.exactText[person.id] ?? ''}
                  onChange={(text) => form.changeExact(person.id, text)}
                />
              ) : covered && share ? (
                <Text variant="amount">{formatMoney(share.shareAmountMinor, state.currency)}</Text>
              ) : null}
            </Pressable>
          );
        })}
      </ListCard>
      {exact && form.amountMinor ? <LeftToSplit leftMinor={split.leftMinor} currency={state.currency} /> : null}
    </Section>
  );
}

function ExactAmount({
  name,
  currency,
  text,
  onChange,
}: {
  name: string;
  currency: string;
  text: string;
  onChange: (text: string) => void;
}) {
  const t = useT();
  return (
    <View className="flex-row items-center gap-1.5">
      <Text className="font-display-medium text-subtle">{currencySymbol(currency)}</Text>
      <Input
        value={text}
        onChangeText={onChange}
        placeholder={zeroIn(currency)}
        keyboardType="decimal-pad"
        inputMode="decimal"
        accessibilityLabel={t('Amount for {name}', { name })}
        className="w-money px-3 py-2 text-right"
      />
    </View>
  );
}

function LeftToSplit({ leftMinor, currency }: { leftMinor: number; currency: string }) {
  const t = useT();
  const amount = formatMoney(Math.abs(leftMinor), currency);
  if (leftMinor === 0) {
    return (
      <Text variant="caption" className="text-settled-strong">
        {t('Adds up to the total.')}
      </Text>
    );
  }
  return (
    <Text variant="error">
      {leftMinor > 0 ? t('{amount} left to split.', { amount }) : t('{amount} more than the total.', { amount })}
    </Text>
  );
}
