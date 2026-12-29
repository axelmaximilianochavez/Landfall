import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/atoms/button';
import { Chip } from '@/components/atoms/chip';
import { Input } from '@/components/atoms/input';
import { Text } from '@/components/atoms/text';
import { TextButton } from '@/components/atoms/text-button';
import { CurrencyPicker } from '@/components/molecules/currency-picker';
import { DateField } from '@/components/molecules/date-field';
import { Field, FieldRow, TextField } from '@/components/molecules/field';
import { FormHeader } from '@/components/molecules/page-header';
import { SubmitButton } from '@/components/molecules/submit-button';
import { AmountCard } from '@/components/organisms/expense/amount-card';
import { BookingChips } from '@/components/organisms/expense/booking-chips';
import { ExpensePhotoField } from '@/components/organisms/expense/expense-photo-field';
import { PayerPicker } from '@/components/organisms/expense/payer-picker';
import { SplitCard } from '@/components/organisms/expense/split-card';
import { DeleteExpenseDialog, RemovePhotoDialog, SaveChangesDialog } from '@/components/organisms/trip/trip-confirm';
import { FormScreen } from '@/components/templates/form-screen';
import { deleteExpense } from '@/db/queries/expense';
import type { FullTrip, TripExpense } from '@/db/queries/trip';
import { useExpenseForm } from '@/hooks/use-expense-form';
import { toISODate } from '@/lib/date';
import { linkableItems, recentCurrencies } from '@/lib/expense-form';
import { freeName } from '@/lib/expense-name';
import { useT } from '@/lib/i18n';
import { EXPENSE_CATEGORIES, formatMoney } from '@/lib/money';
import { displayNameOf } from '@/lib/person';
import { trySave } from '@/lib/save';
import { friendsOn } from '@/lib/trip-friends';
import { CATEGORY_LOOK } from '@/theme/looks';

/** The add-expense form, and the edit form when `expense` is given. */
export function ExpenseForm({ trip, expense }: { trip: FullTrip; expense?: TripExpense }) {
  const t = useT();
  const form = useExpenseForm(trip, expense);
  const { state, patch } = form;
  const editing = !!expense;
  // The pop-up that is open, if any.
  const [asking, setAsking] = useState<'save' | 'delete' | 'photo' | null>(null);
  const closeDialog = () => setAsking(null);

  const save = async () => {
    closeDialog();
    if (await form.save()) router.back();
  };

  // An edit reaches every friend on the event, so it asks first.
  const pressSave = () => {
    if (expense && !form.changed) router.back();
    else if (expense && friendsOn(trip.people).length) setAsking('save');
    else save();
  };

  const amountNote =
    form.inBaseMinor !== null
      ? `≈ ${formatMoney(form.inBaseMinor, trip.baseCurrency)}`
      : form.rateMissing
        ? t('{currency} amount added when online', { currency: trip.baseCurrency })
        : null;

  return (
    <>
      <FormScreen
        footer={
          <>
            {editing ? (
              <Button variant="destructive" size="block" onPress={() => setAsking('delete')}>
                <Text>{t('Delete expense')}</Text>
              </Button>
            ) : null}
            <SubmitButton
              label={form.saving ? t('Saving…') : editing ? t('Save changes') : t('Save expense')}
              missing={form.missing}
              busy={form.saving}
              onPress={pressSave}
            />
          </>
        }
      >
        <FormHeader title={editing ? t('Edit expense') : t('Add expense')} leave={t('Cancel')} />

        <AmountCard
          text={state.amountText}
          currency={state.currency}
          note={amountNote}
          noteLoading={form.rateLoading}
          autoFocus={!editing}
          onChange={form.changeAmount}
        />
        <CurrencyPicker value={state.currency} onChange={form.changeCurrency} recent={recentCurrencies(trip)} />

        <Field label={t('What for')}>
          <Input
            value={state.description}
            onChangeText={(description) => patch({ description })}
            placeholder="Ichiran Ueno"
          />
          {form.twin ? (
            <SameNameNote
              twin={form.twin}
              trip={trip}
              freeName={freeName(trip.expenses, state.description)}
              onUse={(description) => patch({ description })}
            />
          ) : null}
        </Field>

        <FieldRow>
          <DateField
            label={t('Date')}
            value={state.day}
            onChange={(day) => day && patch({ day })}
            max={toISODate(new Date())}
          />
        </FieldRow>

        <BookingChips items={linkableItems(trip, expense)} selectedId={state.itemId} onPress={form.linkTo} />

        <View className="flex-row flex-wrap gap-2">
          {EXPENSE_CATEGORIES.map((category) => (
            <Chip
              key={category}
              size="lg"
              label={t(CATEGORY_LOOK[category].label)}
              selected={category === state.category}
              onPress={() => patch({ category })}
            />
          ))}
        </View>

        <PayerPicker people={trip.people} payer={form.payer} onPick={(paidBy) => patch({ paidBy })} />
        <SplitCard people={trip.people} form={form} />
        <ExpensePhotoField expense={expense} form={form} onRemoveSaved={() => setAsking('photo')} />

        <TextField
          label={t('Memo · optional')}
          value={state.notes}
          onChangeText={(notes) => patch({ notes })}
          placeholder={t('Paid with the hotel card, tip included')}
          multiline
        />
      </FormScreen>

      {expense ? (
        <>
          <SaveChangesDialog
            visible={asking === 'save'}
            name={expense.description}
            people={trip.people}
            onConfirm={save}
            onCancel={closeDialog}
          />
          <DeleteExpenseDialog
            visible={asking === 'delete'}
            name={expense.description}
            people={trip.people}
            onConfirm={() => {
              closeDialog();
              if (trySave(() => deleteExpense(expense.id))) router.back();
            }}
            onCancel={closeDialog}
          />
          <RemovePhotoDialog
            visible={asking === 'photo'}
            later
            people={trip.people}
            onConfirm={() => {
              closeDialog();
              form.changePhoto(null);
            }}
            onCancel={closeDialog}
          />
        </>
      ) : null}
    </>
  );
}

/** Another expense already has this name: says whose it is, and offers a free name. */
function SameNameNote({
  twin,
  trip,
  freeName,
  onUse,
}: {
  twin: TripExpense;
  trip: FullTrip;
  freeName: string;
  onUse: (name: string) => void;
}) {
  const t = useT();
  const payer = trip.people.find((person) => person.id === twin.paidByPersonId);
  return (
    <View className="items-start gap-1">
      <Text variant="error">
        {t('“{name}” is already in this event: {payer} {amount}. Edit that one, or use another name.', {
          name: twin.description,
          payer: payer?.isSelf ? t('you paid') : t('{name} paid', { name: payer ? displayNameOf(payer) : t('Someone') }),
          amount: formatMoney(twin.amountMinor, twin.currency),
        })}
      </Text>
      <TextButton variant="caption" className="text-foreground underline" onPress={() => onUse(freeName)}>
        {t('Use “{name}”', { name: freeName })}
      </TextButton>
    </View>
  );
}
