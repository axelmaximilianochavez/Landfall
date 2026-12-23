import { AntDesign } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PhotoSheet } from '@/components/photo-sheet';
import { PersonAvatar } from '@/components/ui/avatar-stack';
import { BackButton } from '@/components/ui/back-button';
import { Button } from '@/components/ui/button';
import { DetailRow } from '@/components/ui/detail-row';
import { Text } from '@/components/ui/text';
import { removeExpensePhoto } from '@/db/queries/expense';
import { setPhotoFile } from '@/db/queries/photos';
import type { FullTrip, TripExpense } from '@/db/queries/trip';
import { toISODate } from '@/lib/date';
import { plural, useT } from '@/lib/i18n';
import {
  CATEGORY_COLOR,
  CATEGORY_LABEL,
  asCategory,
  formatMoney,
  formatRate,
  isRatePending,
  sharesInBase,
  toBaseMinor,
} from '@/lib/money';
import { displayNameOf, initialOfPerson } from '@/lib/person';
import { dropPhoto } from '@/lib/photo-capture';
import { usePhotoSource } from '@/lib/photo-source';
import { useColors } from '@/lib/theme';
import { formatDayLabel } from '@/lib/timeline';
import { cn } from '@/lib/utils';
import { InkStatusBar } from '@/components/ink-status-bar';

/** One expense in full: amount, photo, memo, who paid and how it is split. */
export function ExpenseDetail({ trip, expense }: { trip: FullTrip; expense: TripExpense }) {
  const t = useT();
  const colors = useColors();
  const [viewingPhoto, setViewingPhoto] = useState(false);
  const photo = usePhotoSource({ uri: expense.photoUri, storagePath: expense.storagePath });
  const hasPhoto = !!(expense.photoUri || expense.storagePath);
  const base = trip.baseCurrency;
  const category = asCategory(expense.category);
  const pending = isRatePending(expense);
  const foreign = expense.currency !== base;
  const payer = trip.people.find((p) => p.id === expense.paidByPersonId);
  const item = trip.items.find((candidate) => candidate.id === expense.itemId);
  const nameOf = (person: (typeof trip.people)[number]) =>
    person.isSelf ? t('You') : displayNameOf(person);

  // Shares in the trip currency. With no rate yet, in the money it was paid in.
  const shares = (
    pending
      ? expense.shares.map((s) => ({ personId: s.personId, minor: s.shareAmountMinor }))
      : sharesInBase(expense, base)
  ).map((share) => ({ ...share, index: trip.people.findIndex((p) => p.id === share.personId) }));
  // Same order as everywhere else: you first, then the trip's people.
  shares.sort((a, b) => a.index - b.index);
  const shareCurrency = pending ? expense.currency : base;
  const rate = formatRate(expense, base);
  const edit = () => router.push(`/trip/${trip.id}/expense/edit/${expense.id}`);

  return (
    <View className="bg-background flex-1">
      <ScrollView contentContainerClassName="pb-8">
        <View className="bg-ink px-5 pb-6">
          <InkStatusBar />
          <SafeAreaView edges={['top']}>
            <View className="flex-row items-center justify-between pb-5 pt-2">
              <BackButton
                fallback={`/trip/${trip.id}`}
                color={colors.inkForeground}
                className="bg-[#FFFFFF1F]"
              />
              <Text variant="mono" className="text-[13px] text-ink-muted">
                {t('EXPENSE')}
              </Text>
              <Pressable
                onPress={edit}
                accessibilityRole="button"
                accessibilityLabel={t('Edit')}
                className="h-[34px] w-[34px] items-center justify-center rounded-full bg-[#FFFFFF1F] active:opacity-70"
              >
                <AntDesign name="edit" size={16} color={colors.inkForeground} />
              </Pressable>
            </View>

            <Text variant="metric" className="text-ink-foreground text-[44px] leading-[46px]">
              {formatMoney(expense.amountMinor, expense.currency)}
            </Text>
            {foreign ? (
              <Text variant="mono" className="mt-1 text-[13px] text-ink-muted">
                {pending
                  ? t('{currency} amount added when online', { currency: base })
                  : `≈ ${formatMoney(toBaseMinor(expense.amountMinor, expense, base), base)}`}
              </Text>
            ) : null}
            <Text variant="h2" className="text-ink-foreground mt-4">
              {expense.description}
            </Text>
            <Text variant="monoSm" className="mt-1 text-ink-subtle">
              {formatDayLabel(t, toISODate(expense.spentAt))} ·{' '}
              <Text variant="monoSm" style={{ color: CATEGORY_COLOR[category] }}>
                {t(CATEGORY_LABEL[category]).toUpperCase()}
              </Text>
            </Text>
          </SafeAreaView>
        </View>

        <View className="gap-4 px-5 pt-4">
          <View className="bg-card overflow-hidden rounded-lg">
            {/* Date and category are in the header, so they are not repeated here. */}
            <DetailRow
              label={t('Paid by')}
              value={payer ? nameOf(payer) : t('Someone')}
              last={!rate && !item}
            />
            <DetailRow label={t('Rate')} value={rate} last={!item} />
            <DetailRow
              label={t('Booking')}
              value={item?.title}
              onPress={item ? () => router.push(`/trip/${trip.id}/item/${item.id}`) : undefined}
              last
            />
          </View>

          <View className="gap-2">
            <Text variant="monoSm">
              {plural(t, shares.length, 'FOR ONE PERSON', 'SPLIT {n} WAYS')}
              {expense.splitMode === 'exact' ? ` · ${t('BY AMOUNT')}` : ''}
            </Text>
            <View className="bg-card overflow-hidden rounded-lg">
              {shares.map((share, i) => {
                const index = share.index;
                const person = trip.people[index];
                return (
                  <View
                    key={share.personId}
                    className={cn(
                      'flex-row items-center gap-3 px-4 py-[13px]',
                      i > 0 && 'border-border border-t'
                    )}
                  >
                    <PersonAvatar
                      index={index}
                      initial={person ? initialOfPerson(person) : '?'}
                      photo={person?.avatarUri}
                      size={32}
                      fontSize={13}
                    />
                    <Text variant="body" className="flex-1">
                      {person ? nameOf(person) : t('Someone')}
                    </Text>
                    <Text variant="metricSm" className="text-[16px]">
                      {formatMoney(share.minor, shareCurrency)}
                    </Text>
                  </View>
                );
              })}
            </View>
          </View>

          {hasPhoto ? (
            <Pressable
              onPress={() => setViewingPhoto(true)}
              accessibilityRole="imagebutton"
              accessibilityLabel={t('Open the photo')}
              className="active:opacity-90"
            >
              <Image
                source={photo}
                style={{
                  width: '100%',
                  aspectRatio: 4 / 3,
                  borderRadius: 16,
                  backgroundColor: colors.well,
                }}
                contentFit="cover"
              />
            </Pressable>
          ) : null}

          {expense.notes ? <Text variant="hand">{expense.notes}</Text> : null}

          <Button variant="outline" size="block" onPress={edit}>
            <Text>{t('Edit expense')}</Text>
          </Button>
        </View>
      </ScrollView>

      {hasPhoto && viewingPhoto ? (
        <PhotoSheet
          photo={{ uri: expense.photoUri, storagePath: expense.storagePath }}
          people={trip.people}
          onSaved={(uri) => setPhotoFile('expenses', expense.id, uri)}
          onRemove={() => {
            removeExpensePhoto(expense.id);
            dropPhoto(expense.photoUri);
            setViewingPhoto(false);
          }}
          onClose={() => setViewingPhoto(false)}
        >
          <Text variant="body" className="font-body-medium" numberOfLines={2}>
            {expense.description}
          </Text>
        </PhotoSheet>
      ) : null}
    </View>
  );
}
