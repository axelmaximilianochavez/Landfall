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

import { CurrencyPicker } from '@/components/currency-picker';
import { DeleteExpenseDialog } from '@/components/delete-expense-dialog';
import { personColor } from '@/components/ui/avatar-stack';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { createExpense, deleteExpense, updateExpense } from '@/db/queries/expense';
import type { FullTrip, TripExpense } from '@/db/queries/trip';
import type { ItemKind } from '@/db/schema';
import { toISODate } from '@/lib/date';
import { getRate } from '@/lib/fx';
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
import { evenShareMinor } from '@/lib/split';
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

/**
 * The add-expense form, and the edit form when `expense` is given.
 * The route resolves the trip and renders this.
 */
export function ExpenseForm({ trip, expense }: { trip: FullTrip; expense?: TripExpense }) {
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
  const [paidBy, setPaidBy] = useState<string | null>(expense?.paidByPersonId ?? null);
  const [pickingPayer, setPickingPayer] = useState(false);
  const [itemId, setItemId] = useState<string | null>(expense?.itemId ?? null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const amountRef = useRef<TextInput>(null);
  // An edit keeps the day it was spent, so its rate stays that day's rate.
  const [spentAt] = useState(() => expense?.spentAt ?? new Date());

  const base = trip.baseCurrency;
  // Used on this trip (newest first), then the trip currency. The last one
  // used is the default, so in Europe you pick EUR once and it stays.
  const recent = [...new Set([...trip.expenses.map((e) => e.currency).reverse(), base])];
  const [currency, setCurrency] = useState(expense?.currency ?? recent[0]);
  const foreign = currency !== base;

  // Editing without changing the currency keeps the rate already saved.
  const keptRate =
    expense && currency === expense.currency && !isRatePending(expense)
      ? expense.rateToBaseMicros
      : null;

  // Otherwise fetch the rate for the day. undefined while loading, null if it failed.
  const [fetched, setFetched] = useState<{ currency: string; rate: number | null } | null>(null);
  useEffect(() => {
    if (currency === base || keptRate !== null) return;
    let live = true;
    getRate(currency, base, toISODate(spentAt)).then((rate) => {
      if (live) setFetched({ currency, rate });
    });
    return () => {
      live = false;
    };
  }, [currency, base, keptRate, spentAt]);
  const rate = fetched?.currency === currency ? fetched.rate : undefined;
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

  const canSave =
    !!amountMinor && amountMinor > 0 && description.trim().length > 0 && covered.length > 0 && !!payerId;

  const toggleCover = (personId: string) =>
    setCovers(covered.includes(personId) ? covered.filter((p) => p !== personId) : [...covered, personId]);

  const save = () => {
    if (!canSave || !amountMinor || !payerId) return;
    const fields = {
      description: description.trim(),
      category,
      amountMinor,
      currency,
      rateToBaseMicros,
      paidByPersonId: payerId,
      coveredPersonIds: covered,
      itemId,
    };
    if (expense) updateExpense({ id: expense.id, ...fields });
    else createExpense({ tripId: trip.id, spentAt, ...fields });
    router.back();
  };

  const remove = () => {
    if (!expense) return;
    setConfirmingDelete(false);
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

  const each = amountMinor && covered.length ? evenShareMinor(amountMinor, covered.length) : 0;
  const placeholder = decimalsFor(currency) === 0 ? '0' : '0.00';

  // Digits only, one separator, capped length. Returns null when the result
  // would be too long, and we drop the keystroke rather than truncate.
  const changeAmount = (next: string) => {
    const cleaned = sanitizeAmountInput(next, currency, MAX_DIGITS);
    if (cleaned !== null) setAmountText(cleaned);
  };

  const changeCurrency = (next: string) => {
    setCurrency(next);
    // '5.50' is fine in EUR but not in JPY, so clean the amount for the new one.
    setAmountText(sanitizeAmountInput(amountText, next, MAX_DIGITS) ?? '');
  };

  return (
    <SafeAreaView edges={['top', 'bottom']} className="bg-background flex-1">
      <KeyboardAvoidingView className="flex-1" behavior="padding">
        <ScrollView contentContainerClassName="gap-5 px-5 pb-5 pt-4" keyboardShouldPersistTaps="handled">
          <View className="flex-row items-center justify-between">
            <Text variant="h1" className="text-[30px] leading-[30px]">
              {editing ? 'Edit expense' : 'Add expense'}
            </Text>
            <Pressable onPress={() => router.back()} accessibilityRole="button">
              <Text variant="body" className="text-muted-foreground">
                Cancel
              </Text>
            </Pressable>
          </View>

          {/* Amount is the point of this screen, so it gets the whole card. */}
          <Pressable
            onPress={() => amountRef.current?.focus()}
            accessibilityRole="none"
            className="bg-card items-center gap-1 overflow-hidden rounded-2xl px-5 py-6"
          >
            <Text variant="monoSm">AMOUNT · {currency.toUpperCase()}</Text>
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
                {base} amount added when online
              </Text>
            ) : null}
            <TextInput
              ref={amountRef}
              value={amountText}
              onChangeText={changeAmount}
              keyboardType="decimal-pad"
              inputMode="decimal"
              autoFocus
              caretHidden
              accessibilityLabel={`Amount in ${currency}`}
              style={StyleSheet.absoluteFill}
              className="opacity-0"
            />
          </Pressable>

          <CurrencyPicker value={currency} onChange={changeCurrency} recent={recent} />

          <View className="gap-[7px]">
            <Text variant="label">What for</Text>
            <Input value={description} onChangeText={setDescription} placeholder="Ichiran Ueno" />
          </View>

          {linkable.length ? (
            <View className="gap-[9px]">
              <View className="gap-[3px]">
                <Text variant="label">Link to a booking · optional</Text>
                <Text variant="caption">
                  Attaches the cost to something on the timeline. Bookings already paid for are
                  not listed.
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
                    {CATEGORY_LABEL[option]}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View className="gap-2">
            <View className="flex-row items-baseline justify-between">
              <Text variant="label">Covers</Text>
              {each > 0 ? (
                <Text variant="monoSm">{formatMoney(each, currency)} EACH</Text>
              ) : null}
            </View>
            <View className="bg-card overflow-hidden rounded-lg">
              {people.map((person, index) => {
                const on = covered.includes(person.id);
                return (
                  <Pressable
                    key={person.id}
                    onPress={() => toggleCover(person.id)}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: on }}
                    className={cn(
                      'flex-row items-center gap-3 px-4 py-[13px] active:opacity-70',
                      index > 0 && 'border-border border-t'
                    )}
                  >
                    <View
                      className={cn(
                        'h-8 w-8 items-center justify-center rounded-full',
                        personColor(index)
                      )}
                    >
                      <Text
                        className={cn(
                          'font-body-semibold text-[13px]',
                          index === 0 ? 'text-primary-foreground' : 'text-white'
                        )}
                      >
                        {initialOfPerson(person)}
                      </Text>
                    </View>
                    <Text variant="body" className="flex-1">
                      {person.isSelf ? 'You' : displayNameOf(person)}
                    </Text>
                    <View
                      className={cn(
                        'h-[26px] w-[26px] items-center justify-center rounded-[8px]',
                        on ? 'bg-primary' : 'border-input border'
                      )}
                    >
                      {on ? (
                        <Text className="text-primary-foreground text-[14px] leading-[16px]">✓</Text>
                      ) : null}
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View className="gap-2">
            <Pressable
              onPress={() => setPickingPayer((open) => !open)}
              accessibilityRole="button"
              className="bg-well flex-row items-center justify-between rounded-md px-4 py-[14px] active:opacity-80"
            >
              <Text variant="body">Paid by</Text>
              <Text variant="body" className="text-muted-foreground">
                {payer ? (payer.isSelf ? 'You' : displayNameOf(payer)) : '—'}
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
                    <Text variant="body">{person.isSelf ? 'You' : displayNameOf(person)}</Text>
                    {person.id === payerId ? <Text variant="monoSm">PAID</Text> : null}
                  </Pressable>
                ))}
              </View>
            ) : null}
          </View>
        </ScrollView>

        <View className="border-border bg-background/95 gap-[10px] border-t px-5 pb-4 pt-3">
          {editing ? (
            <Button variant="destructive" size="block" onPress={() => setConfirmingDelete(true)}>
              <Text>Delete expense</Text>
            </Button>
          ) : null}
          <Button size="block" onPress={save} disabled={!canSave}>
            <Text>{editing ? 'Save changes' : 'Save expense'}</Text>
          </Button>
        </View>
      </KeyboardAvoidingView>

      {expense ? (
        <DeleteExpenseDialog
          expense={confirmingDelete ? expense : null}
          onConfirm={remove}
          onCancel={() => setConfirmingDelete(false)}
        />
      ) : null}
    </SafeAreaView>
  );
}
