import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { Button } from '@/components/atoms/button';
import { PhotoFrame } from '@/components/atoms/photo-frame';
import { Text } from '@/components/atoms/text';
import { DetailList } from '@/components/molecules/detail-list';
import { InkHeader } from '@/components/molecules/ink-header';
import { ListCard } from '@/components/molecules/list-card';
import { PersonAvatar } from '@/components/molecules/person-avatar';
import { PhotoSheet } from '@/components/organisms/photo/photo-sheet';
import { removeExpensePhoto } from '@/db/queries/expense';
import { setPhotoFile } from '@/db/queries/photos';
import type { FullTrip, TripExpense } from '@/db/queries/trip';
import { toISODate } from '@/lib/date';
import { plural, useT } from '@/lib/i18n';
import { asCategory, formatMoney, formatRate, isRatePending, sharesInBase, toBaseMinor } from '@/lib/money';
import { nameOrYou } from '@/lib/person';
import { dropPhoto } from '@/lib/photo-capture';
import { usePhotoSource } from '@/lib/photo-source';
import { trySave } from '@/lib/save';
import { formatDayLabel } from '@/lib/timeline';
import { CATEGORY_LOOK } from '@/theme/looks';

/** One expense in full: amount, photo, memo, who paid and how it is split. */
export function ExpenseDetail({ trip, expense }: { trip: FullTrip; expense: TripExpense }) {
  const t = useT();
  const payer = trip.people.find((person) => person.id === expense.paidByPersonId);
  const item = trip.items.find((other) => other.id === expense.itemId);
  const edit = () => router.push(`/trip/${trip.id}/expense/edit/${expense.id}`);

  return (
    <View className="bg-background flex-1">
      <ScrollView contentContainerClassName="pb-8">
        <ExpenseHeader trip={trip} expense={expense} onEdit={edit} />

        <View className="gap-4 px-5 pt-4">
          {/* Date and category are in the header, so they are not repeated here. */}
          <DetailList
            details={[
              { label: t('Paid by'), value: nameOrYou(t, payer) },
              { label: t('Rate'), value: formatRate(expense, trip.baseCurrency) },
              {
                label: t('Booking'),
                value: item?.title,
                onPress: item && (() => router.push(`/trip/${trip.id}/item/${item.id}`)),
              },
            ]}
          />
          <Shares trip={trip} expense={expense} />
          <ExpensePhoto trip={trip} expense={expense} />
          {expense.notes ? <Text variant="hand">{expense.notes}</Text> : null}
          <Button variant="outline" size="block" onPress={edit}>
            <Text>{t('Edit expense')}</Text>
          </Button>
        </View>
      </ScrollView>
    </View>
  );
}

type Props = { trip: FullTrip; expense: TripExpense };

function ExpenseHeader({ trip, expense, onEdit }: Props & { onEdit: () => void }) {
  const t = useT();
  const base = trip.baseCurrency;
  const look = CATEGORY_LOOK[asCategory(expense.category)];
  return (
    <InkHeader
      fallback={`/trip/${trip.id}`}
      label={
        <Text variant="monoMd" className="text-ink-muted">
          {t('EXPENSE')}
        </Text>
      }
      action={{ icon: 'ant:edit', label: t('Edit'), onPress: onEdit }}
    >
      <Text variant="metricXl" className="text-ink-foreground">
        {formatMoney(expense.amountMinor, expense.currency)}
      </Text>
      {expense.currency !== base ? (
        <Text variant="monoMd" className="text-ink-muted mt-1">
          {isRatePending(expense)
            ? t('{currency} amount added when online', { currency: base })
            : `≈ ${formatMoney(toBaseMinor(expense.amountMinor, expense, base), base)}`}
        </Text>
      ) : null}
      <Text variant="h2" className="text-ink-foreground mt-4">
        {expense.description}
      </Text>
      <Text variant="eyebrow" className="text-ink-subtle mt-1">
        {formatDayLabel(t, toISODate(expense.spentAt))} ·{' '}
        <Text variant="eyebrow" style={{ color: look.color }}>
          {t(look.label).toUpperCase()}
        </Text>
      </Text>
    </InkHeader>
  );
}

/** Who it was for, and how much each. In the money it was paid in while there is no rate yet. */
function Shares({ trip, expense }: Props) {
  const t = useT();
  const pending = isRatePending(expense);
  const currency = pending ? expense.currency : trip.baseCurrency;
  const shares = pending
    ? expense.shares.map((share) => ({ personId: share.personId, minor: share.shareAmountMinor }))
    : sharesInBase(expense, trip.baseCurrency);
  // Same order as everywhere else: you first, then the event's people.
  const rows = shares
    .map((share) => ({ ...share, index: trip.people.findIndex((person) => person.id === share.personId) }))
    .sort((a, b) => a.index - b.index);

  return (
    <View className="gap-2">
      <Text variant="eyebrow">
        {plural(t, rows.length, 'FOR ONE PERSON', 'SPLIT {n} WAYS')}
        {expense.splitMode === 'exact' ? ` · ${t('BY AMOUNT')}` : ''}
      </Text>
      <ListCard>
        {rows.map(({ personId, minor, index }) => (
          <View key={personId} className="flex-row items-center gap-3 px-4 py-3.25">
            <PersonAvatar person={trip.people[index]} index={index} />
            <Text variant="body" className="flex-1">
              {nameOrYou(t, trip.people[index])}
            </Text>
            <Text variant="amount">{formatMoney(minor, currency)}</Text>
          </View>
        ))}
      </ListCard>
    </View>
  );
}

function ExpensePhoto({ trip, expense }: Props) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const photo = { uri: expense.photoUri, storagePath: expense.storagePath };
  const source = usePhotoSource(photo);
  if (!photo.uri && !photo.storagePath) return null;

  const close = () => setOpen(false);
  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="imagebutton"
        accessibilityLabel={t('Open the photo')}
        className="active:opacity-90"
      >
        <PhotoFrame source={source} ratio={4 / 3} />
      </Pressable>
      {open ? (
        <PhotoSheet
          photo={photo}
          people={trip.people}
          onSaved={(uri) => trySave(() => setPhotoFile('expenses', expense.id, uri))}
          onRemove={() => {
            if (trySave(() => removeExpensePhoto(expense.id))) dropPhoto(expense.photoUri);
            close();
          }}
          onClose={close}
        >
          <Text variant="body" className="font-body-medium" numberOfLines={2}>
            {expense.description}
          </Text>
        </PhotoSheet>
      ) : null}
    </>
  );
}
