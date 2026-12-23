import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AddPhoto, PhotoButton, PhotoProblemNote } from '@/components/add-photo';
import { CurrencyPicker } from '@/components/currency-picker';
import { DeleteExpenseDialog, RemovePhotoDialog, SaveChangesDialog } from '@/components/trip-confirm';
import { PersonAvatar } from '@/components/ui/avatar-stack';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { DateField } from '@/components/ui/date-field';
import { Input } from '@/components/ui/input';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Text } from '@/components/ui/text';
import { createExpense, deleteExpense, updateExpense } from '@/db/queries/expense';
import type { FullTrip, TripExpense } from '@/db/queries/trip';
import type { ItemKind } from '@/db/schema';
import { fromISODate, toISODate } from '@/lib/date';
import { freeName, sameNameExpense } from '@/lib/expense-name';
import { getRate } from '@/lib/fx';
import { useT, type Label } from '@/lib/i18n';
import {
  CATEGORY_LABEL,
  EXPENSE_CATEGORIES,
  RATE_PENDING,
  asCategory,
  currencySymbol,
  decimalsFor,
  formatMoney,
  groupDigits,
  isRatePending,
  minorToInput,
  parseAmountToMinor,
  rateToMicros,
  sanitizeAmountInput,
  toBaseMinor,
  type ExpenseCategory,
} from '@/lib/money';
import { displayNameOf, initialOfPerson } from '@/lib/person';
import { dropPhoto, keepPhoto, type PhotoProblem } from '@/lib/photo-capture';
import { usePhotoSource } from '@/lib/photo-source';
import { splitEqually } from '@/lib/split';
import { useColors } from '@/lib/theme';
import { friendsOn } from '@/lib/trip-friends';
import { cn } from '@/lib/utils';

/** Longest amount the field accepts. Separators do not count. */
const MAX_DIGITS = 7;

/** Linking a booking picks the obvious category; you can still change it. */
const CATEGORY_FOR_KIND: Record<ItemKind, ExpenseCategory> = {
  flight: 'transit',
  transport: 'transit',
  lodging: 'stay',
  activity: 'other',
};

/** The dot beside each booking, in that kind's colour (design canvas 1a). */
const KIND_DOT: Record<ItemKind, string> = {
  flight: 'bg-transit',
  transport: 'bg-transit',
  lodging: 'bg-stay',
  activity: 'bg-place',
};

type Split = 'equal' | 'exact';

const SPLIT_OPTIONS: { value: Split; label: Label }[] = [
  { value: 'equal', label: 'Equally' },
  { value: 'exact', label: 'Amounts' },
];

/** `day` ('YYYY-MM-DD') at the clock time of `time`. */
function onDay(day: string, time: Date): Date {
  const date = fromISODate(day);
  date.setHours(time.getHours(), time.getMinutes(), time.getSeconds(), time.getMilliseconds());
  return date;
}

/**
 * The add-expense form, and the edit form when `expense` is given.
 * The route resolves the trip and renders this.
 */
export function ExpenseForm({ trip, expense }: { trip: FullTrip; expense?: TripExpense }) {
  const t = useT();
  const colors = useColors();
  const editing = !!expense;
  const [amountText, setAmountText] = useState(
    expense ? minorToInput(expense.amountMinor, expense.currency) : ''
  );
  const [description, setDescription] = useState(expense?.description ?? '');
  const [category, setCategory] = useState<ExpenseCategory>(
    expense ? asCategory(expense.category) : 'food'
  );
  const [covers, setCovers] = useState<string[] | null>(
    expense ? expense.shares.map((s) => s.personId) : null
  );
  // 'equal' shares the total evenly; 'exact' uses an amount typed for each person.
  const [splitMode, setSplitMode] = useState<Split>(
    expense?.splitMode === 'exact' ? 'exact' : 'equal'
  );
  // The typed amounts as text, by person. An edit starts from the saved shares.
  const [exactText, setExactText] = useState<Record<string, string>>(() =>
    expense
      ? Object.fromEntries(
          expense.shares.map((s) => [s.personId, minorToInput(s.shareAmountMinor, expense.currency)])
        )
      : {}
  );
  const [paidBy, setPaidBy] = useState<string | null>(expense?.paidByPersonId ?? null);
  const [pickingPayer, setPickingPayer] = useState(false);
  const [itemId, setItemId] = useState<string | null>(expense?.itemId ?? null);
  // The pop-up that is open, if any.
  const [asking, setAsking] = useState<'save' | 'delete' | null>(null);
  const [removingPhoto, setRemovingPhoto] = useState(false);
  const amountRef = useRef<TextInput>(null);
  // The day it was spent: today for a new one. Foreign money uses that day's rate.
  const [day, setDay] = useState(() => toISODate(expense?.spentAt ?? new Date()));
  const today = toISODate(new Date());
  const [notes, setNotes] = useState(expense?.notes ?? '');
  // A photo added here, or null for removed. undefined: still the saved one.
  const [newPhoto, setNewPhoto] = useState<string | null>();
  const photoUri = newPhoto === undefined ? (expense?.photoUri ?? null) : newPhoto;
  const storagePath = newPhoto === undefined ? (expense?.storagePath ?? null) : null;
  const photo = usePhotoSource({ uri: photoUri, storagePath });
  const hasPhoto = !!(photoUri || storagePath);
  const [photoProblem, setPhotoProblem] = useState<PhotoProblem | null>(null);
  const [saving, setSaving] = useState(false);

  const base = trip.baseCurrency;
  // Used on this trip (newest first), then the trip currency. The last one
  // used is the default, so in Europe you pick EUR once and it stays.
  const recent = [...new Set([...trip.expenses.map((e) => e.currency).reverse(), base])];
  const [currency, setCurrency] = useState(expense?.currency ?? recent[0]);
  const foreign = currency !== base;

  // Editing without changing the currency or the day keeps the rate already saved.
  const keptRate =
    expense &&
    currency === expense.currency &&
    day === toISODate(expense.spentAt) &&
    !isRatePending(expense)
      ? expense.rateToBaseMicros
      : null;

  // Otherwise fetch the rate for the day. undefined while loading, null if it failed.
  const [fetched, setFetched] = useState<{
    currency: string;
    day: string;
    rate: number | null;
  } | null>(null);
  useEffect(() => {
    if (currency === base || keptRate !== null) return;
    let live = true;
    getRate(currency, base, day).then((rate) => {
      if (live) setFetched({ currency, day, rate });
    });
    return () => {
      live = false;
    };
  }, [currency, base, keptRate, day]);
  const rate = fetched?.currency === currency && fetched.day === day ? fetched.rate : undefined;
  // No rate yet (offline): save anyway, the trip screen fills it in later.
  const rateToBaseMicros = !foreign
    ? 1_000_000
    : (keptRate ?? (rate ? rateToMicros(rate) : RATE_PENDING));

  const amountMinor = parseAmountToMinor(amountText, currency);
  const inBase =
    foreign && amountMinor && rateToBaseMicros !== RATE_PENDING
      ? toBaseMinor(amountMinor, { currency, rateToBaseMicros }, base)
      : null;
  const people = trip.people;
  const self = people.find((p) => p.isSelf);
  const covered = covers ?? people.map((p) => p.id); // default: everyone
  const payerId = paidBy ?? self?.id ?? people[0]?.id;
  const payer = people.find((p) => p.id === payerId);

  // In the trip's order, so an equal split always gives any extra yen to the same people.
  const coveredIds = people.filter((p) => covered.includes(p.id)).map((p) => p.id);
  const equalShares = amountMinor ? splitEqually(amountMinor, coveredIds) : [];
  const exactShares = coveredIds
    .map((personId) => ({
      personId,
      shareAmountMinor: parseAmountToMinor(exactText[personId] ?? '', currency) ?? 0,
    }))
    .filter((share) => share.shareAmountMinor > 0);
  // Still to share out with typed amounts. Below zero: more than the total.
  const leftMinor = (amountMinor ?? 0) - exactShares.reduce((sum, s) => sum + s.shareAmountMinor, 0);
  const splitReady =
    splitMode === 'equal' ? coveredIds.length > 0 : exactShares.length > 0 && leftMinor === 0;

  // Two expenses with one name are easy to mix up, or the same thing added twice.
  const twin = sameNameExpense(trip.expenses, description, expense);
  const twinPayer = people.find((p) => p.id === twin?.paidByPersonId);

  const canSave =
    !!amountMinor &&
    amountMinor > 0 &&
    description.trim().length > 0 &&
    !twin &&
    splitReady &&
    !!payerId;

  // What the form holds now, to notice when an edit changed nothing.
  const draft = JSON.stringify([
    description.trim(),
    category,
    amountMinor,
    currency,
    payerId,
    splitMode,
    splitMode === 'exact' ? exactShares : coveredIds,
    itemId,
    day,
    notes.trim(),
    // In an object, so a removed photo (null) differs from an unchanged one (undefined).
    { newPhoto },
  ]);
  const [firstDraft] = useState(draft);

  const toggleCover = (personId: string) =>
    setCovers(covered.includes(personId) ? covered.filter((p) => p !== personId) : [...covered, personId]);

  const changePhoto = (uri: string | null) => {
    setNewPhoto(uri);
    setPhotoProblem(null);
  };

  // An edit reaches every friend on the trip, so it asks first.
  const pressSave = () => {
    if (!canSave) return;
    if (expense && draft === firstDraft) router.back();
    else if (expense && friendsOn(people).length) setAsking('save');
    else save();
  };

  const save = async () => {
    setAsking(null);
    if (!canSave || saving || !amountMinor || !payerId) return;
    setSaving(true);
    let keptPhoto: string | null | undefined;
    try {
      keptPhoto = newPhoto ? await keepPhoto(newPhoto) : newPhoto;
    } catch {
      setSaving(false);
      setPhotoProblem('failed');
      return;
    }
    const fields = {
      description: description.trim(),
      category,
      amountMinor,
      currency,
      rateToBaseMicros,
      paidByPersonId: payerId,
      coveredPersonIds: coveredIds,
      splitMode,
      exactShares,
      itemId,
      // Keeps the time of day, so the order within a day does not change.
      spentAt: onDay(day, expense?.spentAt ?? new Date()),
      photoUri: keptPhoto,
      notes: notes.trim() || null,
    };
    if (expense) updateExpense({ id: expense.id, ...fields });
    else createExpense({ tripId: trip.id, ...fields });
    // The old photo was replaced or removed: delete it if it was the app's own copy.
    if (newPhoto !== undefined) dropPhoto(expense?.photoUri);
    router.back();
  };

  const remove = () => {
    if (!expense) return;
    setAsking(null);
    deleteExpense(expense.id);
    router.back();
  };

  // Bookings you can attach this to. Anything already paid for drops off the
  // list, so the same flight cannot be expensed twice.
  const spokenFor = new Set(
    trip.expenses
      .filter((other) => other.id !== expense?.id)
      .map((other) => other.itemId)
      .filter(Boolean)
  );
  const linkable = trip.items.filter((item) => !spokenFor.has(item.id));
  const linkedItem = trip.items.find((item) => item.id === itemId);

  const linkTo = (item: (typeof trip.items)[number]) => {
    if (item.id === itemId) {
      setItemId(null);
      return;
    }
    setItemId(item.id);
    setCategory(CATEGORY_FOR_KIND[item.kind]);
    // Only fill the description when there is nothing worth keeping, so
    // tapping a booking never wipes something you typed.
    if (!description.trim() || description.trim() === linkedItem?.title) {
      setDescription(item.title);
    }
  };

  const placeholder = decimalsFor(currency) === 0 ? '0' : '0.00';

  // Digits only, one separator, capped length. Returns null when the result
  // would be too long, and we drop the keystroke rather than truncate.
  const changeAmount = (next: string) => {
    const cleaned = sanitizeAmountInput(next, currency, MAX_DIGITS);
    if (cleaned !== null) setAmountText(cleaned);
  };

  const changeSplitMode = (next: Split) => {
    // Typed amounts start from the equal split, so they already add up.
    if (next === 'exact') {
      setExactText(
        Object.fromEntries(
          equalShares.map((s) => [s.personId, minorToInput(s.shareAmountMinor, currency)])
        )
      );
    }
    setSplitMode(next);
  };

  const changeExact = (personId: string, next: string) => {
    const cleaned = sanitizeAmountInput(next, currency, MAX_DIGITS);
    if (cleaned !== null) setExactText({ ...exactText, [personId]: cleaned });
  };

  const changeCurrency = (next: string) => {
    setCurrency(next);
    // '5.50' is fine in EUR but not in JPY, so clean the amounts for the new one.
    setAmountText(sanitizeAmountInput(amountText, next, MAX_DIGITS) ?? '');
    setExactText(
      Object.fromEntries(
        Object.entries(exactText).map(([id, text]) => [
          id,
          sanitizeAmountInput(text, next, MAX_DIGITS) ?? '',
        ])
      )
    );
  };

  return (
    <SafeAreaView edges={['top', 'bottom']} className="bg-background flex-1">
      <KeyboardAvoidingView className="flex-1" behavior="padding">
        <ScrollView contentContainerClassName="gap-5 px-5 pb-5 pt-4" keyboardShouldPersistTaps="handled">
          <View className="flex-row items-center justify-between">
            <Text variant="h1" className="text-[30px] leading-[30px]">
              {editing ? t('Edit expense') : t('Add expense')}
            </Text>
            <Pressable onPress={() => router.back()} accessibilityRole="button">
              <Text variant="body" className="text-muted-foreground">
                {t('Cancel')}
              </Text>
            </Pressable>
          </View>

          {/* Amount is the point of this screen, so it gets the whole card. */}
          <Pressable
            onPress={() => amountRef.current?.focus()}
            accessibilityRole="none"
            className="bg-card items-center gap-1 overflow-hidden rounded-2xl px-5 py-6"
          >
            <Text variant="monoSm">{t('AMOUNT')} · {currency.toUpperCase()}</Text>
            {/* The amount is drawn as text and the input sits invisibly on
                top. Letting a TextInput size itself fights its intrinsic
                width, clips the first digit once the text overflows, and
                leaves no room to group thousands. Drawing it means the layout
                is ours: always centred, never clipped, grouped as you type. */}
            <View className="w-full flex-row items-baseline justify-center">
              <Text className="font-display-medium text-subtle mr-[7px] text-[34px]">
                {currencySymbol(currency)}
              </Text>
              <Text
                className={cn(
                  'font-display-medium text-[52px]',
                  amountText ? 'text-foreground' : 'text-subtle'
                )}
              >
                {amountText ? groupDigits(amountText) : placeholder}
              </Text>
            </View>
            {inBase !== null ? (
              <Text variant="mono" className="text-muted-foreground text-[13px]">
                ≈ {formatMoney(inBase, base)}
              </Text>
            ) : foreign && amountMinor && keptRate === null && rate === null ? (
              <Text variant="mono" className="text-muted-foreground text-[13px]">
                {t('{currency} amount added when online', { currency: base })}
              </Text>
            ) : null}
            <TextInput
              ref={amountRef}
              value={amountText}
              onChangeText={changeAmount}
              keyboardType="decimal-pad"
              inputMode="decimal"
              autoFocus={!editing}
              caretHidden
              accessibilityLabel={t('Amount in {currency}', { currency })}
              style={StyleSheet.absoluteFill}
              className="opacity-0"
            />
          </Pressable>

          <CurrencyPicker value={currency} onChange={changeCurrency} recent={recent} />

          <View className="gap-[7px]">
            <Text variant="label">{t('What for')}</Text>
            <Input value={description} onChangeText={setDescription} placeholder="Ichiran Ueno" />
            {twin ? (
              <View className="gap-1">
                <Text variant="caption" className="text-owed-strong">
                  {t('“{name}” is already in this event: {payer} {amount}. Edit that one, or use another name.', {
                    name: twin.description,
                    payer: twinPayer?.isSelf
                      ? t('you paid')
                      : t('{name} paid', { name: twinPayer ? displayNameOf(twinPayer) : t('Someone') }),
                    amount: formatMoney(twin.amountMinor, twin.currency),
                  })}
                </Text>
                <Pressable
                  onPress={() => setDescription(freeName(trip.expenses, description))}
                  accessibilityRole="button"
                  hitSlop={8}
                >
                  <Text variant="caption" className="text-foreground underline">
                    {t('Use “{name}”', { name: freeName(trip.expenses, description) })}
                  </Text>
                </Pressable>
              </View>
            ) : null}
          </View>

          <View className="flex-row">
            <DateField
              label={t('Date')}
              value={day}
              onChange={(next) => next && setDay(next)}
              max={today}
            />
          </View>

          {linkable.length ? (
            <View className="gap-[9px]">
              <View className="gap-[3px]">
                <Text variant="label">{t('Link to a booking · optional')}</Text>
                <Text variant="caption">
                  {t('Attaches the cost to something on the timeline. Bookings already paid for are not listed.')}
                </Text>
              </View>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerClassName="gap-2 pr-5"
              >
                {linkable.map((item) => {
                  const on = item.id === itemId;
                  return (
                    <Pressable
                      key={item.id}
                      onPress={() => linkTo(item)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: on }}
                      className={cn(
                        'max-w-[220px] flex-row items-center gap-2 rounded-full py-[9px] pl-[12px] pr-[15px]',
                        on ? 'bg-primary' : 'bg-well'
                      )}
                    >
                      <View className={cn('h-[7px] w-[7px] rounded-full', KIND_DOT[item.kind])} />
                      <Text
                        numberOfLines={1}
                        className={cn(
                          'font-body-medium text-[13.5px]',
                          on ? 'text-primary-foreground' : 'text-muted-foreground'
                        )}
                      >
                        {item.title}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          ) : null}

          <View className="flex-row flex-wrap gap-2">
            {EXPENSE_CATEGORIES.map((option) => {
              const on = option === category;
              return (
                <Pressable
                  key={option}
                  onPress={() => setCategory(option)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  className={cn('rounded-full px-[18px] py-[10px]', on ? 'bg-primary' : 'bg-well')}
                >
                  <Text
                    className={cn(
                      'font-body-medium text-[14px]',
                      on ? 'text-primary-foreground' : 'text-muted-foreground'
                    )}
                  >
                    {t(CATEGORY_LABEL[option])}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View className="gap-2">
            <Pressable
              onPress={() => setPickingPayer((open) => !open)}
              accessibilityRole="button"
              className="bg-well flex-row items-center justify-between rounded-md px-4 py-[14px] active:opacity-80"
            >
              <Text variant="body">{t('Paid by')}</Text>
              <Text variant="body" className="text-muted-foreground">
                {payer ? (payer.isSelf ? t('You') : displayNameOf(payer)) : '—'}
              </Text>
            </Pressable>
            {pickingPayer ? (
              <View className="bg-card overflow-hidden rounded-lg">
                {people.map((person, index) => (
                  <Pressable
                    key={person.id}
                    onPress={() => {
                      setPaidBy(person.id);
                      setPickingPayer(false);
                    }}
                    accessibilityRole="button"
                    className={cn(
                      'flex-row items-center justify-between px-4 py-[13px] active:opacity-70',
                      index > 0 && 'border-border border-t'
                    )}
                  >
                    <Text variant="body">{person.isSelf ? t('You') : displayNameOf(person)}</Text>
                    {person.id === payerId ? <Text variant="monoSm">{t('PAID')}</Text> : null}
                  </Pressable>
                ))}
              </View>
            ) : null}
          </View>

          <View className="gap-2">
            <View className="flex-row items-center justify-between gap-3">
              <Text variant="label">{t('Covers')}</Text>
              <View className="w-[196px]">
                <SegmentedControl
                  options={SPLIT_OPTIONS}
                  value={splitMode}
                  onChange={changeSplitMode}
                />
              </View>
            </View>
            <View className="bg-card overflow-hidden rounded-lg">
              {people.map((person, index) => {
                const on = covered.includes(person.id);
                const name = person.isSelf ? t('You') : displayNameOf(person);
                const share = equalShares.find((s) => s.personId === person.id);
                return (
                  <Pressable
                    key={person.id}
                    onPress={() => toggleCover(person.id)}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: on }}
                    className={cn(
                      'min-h-[58px] flex-row items-center gap-3 px-4 py-[10px] active:opacity-70',
                      index > 0 && 'border-border border-t'
                    )}
                  >
                    <Checkbox checked={on} />
                    <PersonAvatar
                      index={index}
                      initial={initialOfPerson(person)}
                      photo={person.avatarUri}
                      size={32}
                      fontSize={13}
                    />
                    <Text variant="body" className="flex-1" numberOfLines={1}>
                      {name}
                    </Text>
                    {on && splitMode === 'exact' ? (
                      <View className="flex-row items-center gap-[6px]">
                        <Text className="font-display-medium text-subtle text-[15px]">
                          {currencySymbol(currency)}
                        </Text>
                        <Input
                          value={exactText[person.id] ?? ''}
                          onChangeText={(next) => changeExact(person.id, next)}
                          placeholder={placeholder}
                          keyboardType="decimal-pad"
                          inputMode="decimal"
                          accessibilityLabel={t('Amount for {name}', { name })}
                          className="w-[104px] px-3 py-[8px] text-right"
                        />
                      </View>
                    ) : on && share ? (
                      <Text variant="metricSm" className="text-[16px]">
                        {formatMoney(share.shareAmountMinor, currency)}
                      </Text>
                    ) : null}
                  </Pressable>
                );
              })}
            </View>
            {splitMode === 'exact' && amountMinor ? (
              <Text
                variant="caption"
                className={leftMinor === 0 ? 'text-settled-strong' : 'text-owed-strong'}
              >
                {leftMinor === 0
                  ? t('Adds up to the total.')
                  : leftMinor > 0
                    ? t('{amount} left to split.', { amount: formatMoney(leftMinor, currency) })
                    : t('{amount} more than the total.', { amount: formatMoney(-leftMinor, currency) })}
              </Text>
            ) : null}
          </View>

          <View className="gap-[9px]">
            <Text variant="label">{t('Photo · optional')}</Text>
            {hasPhoto ? (
              <>
                <Image
                  source={photo}
                  style={{ width: '100%', aspectRatio: 4 / 3, borderRadius: 16, backgroundColor: colors.well }}
                  contentFit="cover"
                />
                {/* To change a photo, remove it first, so nobody loses one by accident. */}
                <View className="flex-row">
                  <PhotoButton
                    icon="trash-can-outline"
                    label={t('Remove photo')}
                    destructive
                    // Only a saved photo is seen by friends, so only that one asks.
                    onPress={() => (newPhoto ? changePhoto(null) : setRemovingPhoto(true))}
                  />
                </View>
              </>
            ) : (
              <>
                <Text variant="caption">{t('A receipt, the meal, the ticket. Shown when you open the expense.')}</Text>
                <AddPhoto onAdd={(added) => changePhoto(added.uri)} locate={false} />
              </>
            )}
            <PhotoProblemNote problem={photoProblem} />
          </View>

          <View className="gap-[7px]">
            <Text variant="label">{t('Memo · optional')}</Text>
            <Input
              value={notes}
              onChangeText={setNotes}
              placeholder={t('Paid with the hotel card, tip included')}
              multiline
              className="min-h-[76px] py-3"
              textAlignVertical="top"
            />
          </View>
        </ScrollView>

        <View className="border-border bg-background/95 gap-[10px] border-t px-5 pb-4 pt-3">
          {editing ? (
            <Button variant="destructive" size="block" onPress={() => setAsking('delete')}>
              <Text>{t('Delete expense')}</Text>
            </Button>
          ) : null}
          <Button size="block" onPress={pressSave} disabled={!canSave || saving}>
            <Text>{saving ? t('Saving…') : editing ? t('Save changes') : t('Save expense')}</Text>
          </Button>
        </View>
      </KeyboardAvoidingView>

      {expense ? (
        <>
          <SaveChangesDialog
            visible={asking === 'save'}
            name={expense.description}
            people={people}
            onConfirm={save}
            onCancel={() => setAsking(null)}
          />
          <DeleteExpenseDialog
            visible={asking === 'delete'}
            name={expense.description}
            people={people}
            onConfirm={remove}
            onCancel={() => setAsking(null)}
          />
          <RemovePhotoDialog
            visible={removingPhoto}
            later
            people={people}
            onConfirm={() => {
              setRemovingPhoto(false);
              changePhoto(null);
            }}
            onCancel={() => setRemovingPhoto(false)}
          />
        </>
      ) : null}
    </SafeAreaView>
  );
}
