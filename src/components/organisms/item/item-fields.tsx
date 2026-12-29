import type { ReactNode } from 'react';

import { AddressField } from '@/components/molecules/address-field';
import { DateField } from '@/components/molecules/date-field';
import { FieldRow, TextField } from '@/components/molecules/field';
import { FlightLookup } from '@/components/organisms/item/flight-lookup';
import type { FullTrip } from '@/db/queries/trip';
import type { ItemFormModel } from '@/hooks/use-item-form';
import { formatTripDates } from '@/lib/date';
import { useT } from '@/lib/i18n';
import type { FormKind } from '@/lib/item-form';

type FieldsProps = {
  trip: FullTrip;
  form: ItemFormModel;
  /** The destination: it goes between "when" and "where". */
  children: ReactNode;
};

/** The days you can pick, and a line that says which ones they are. */
function useTripDays({ startDate, endDate }: FullTrip) {
  const t = useT();
  const hint = startDate || endDate ? t('Within {dates}', { dates: formatTripDates(t, startDate, endDate) }) : undefined;
  return { min: startDate, max: endDate, hint };
}

function Address({ form }: { form: ItemFormModel }) {
  const t = useT();
  return (
    <AddressField
      label={t('Address')}
      {...form.text('address')}
      picked={form.place}
      onPick={form.pickPlace}
      placeholder="10 Toegye-ro, Jung-gu"
    />
  );
}

function Confirmation({ form }: { form: ItemFormModel }) {
  const t = useT();
  return (
    <TextField label={t('Confirmation')} {...form.text('confirmation')} placeholder="7QK4ZP" autoCapitalize="characters" />
  );
}

/** A flight or a train. */
function TransitFields({ trip, form, children }: FieldsProps) {
  const t = useT();
  const days = useTripDays(trip);
  const flight = form.state.kind === 'flight';
  return (
    <>
      <TextField
        label={flight ? t('Flight number') : t('Operator')}
        {...form.text('code')}
        placeholder={flight ? 'TR 885' : t('Shinkansen')}
        autoCapitalize="characters"
      />
      {/* The date comes straight after the number: together they are what the
          lookup needs. */}
      <FieldRow>
        <DateField label={t('Date')} {...form.when('date')} {...days} />
      </FieldRow>
      {flight ? <FlightLookup form={form} /> : null}
      <FieldRow>
        <TextField half label={t('From')} {...form.text('from')} placeholder="NRT" />
        <TextField half label={t('To')} {...form.text('to')} placeholder="SIN" />
      </FieldRow>
      <FieldRow>
        <DateField label={t('Departs')} {...form.when('time')} mode="time" placeholder="—" />
        <DateField label={t('Arrives')} {...form.when('endTime')} mode="time" placeholder="—" />
      </FieldRow>

      {children}

      <FieldRow>
        <TextField
          half
          label={flight ? t('From terminal') : t('From platform')}
          {...form.text('fromTerminal')}
          placeholder="1"
          autoCapitalize="characters"
        />
        <TextField
          half
          label={flight ? t('To terminal') : t('To platform')}
          {...form.text('toTerminal')}
          placeholder="2"
          autoCapitalize="characters"
        />
      </FieldRow>
      <FieldRow>
        {flight ? (
          <TextField half label={t('Gate')} {...form.text('gate')} placeholder="18" autoCapitalize="characters" />
        ) : (
          <TextField half label={t('Car')} {...form.text('car')} placeholder="4" autoCapitalize="characters" />
        )}
        <TextField half label={t('Seat')} {...form.text('seat')} placeholder="24A" autoCapitalize="characters" />
      </FieldRow>
      <Confirmation form={form} />
    </>
  );
}

function StayFields({ trip, form, children }: FieldsProps) {
  const t = useT();
  const days = useTripDays(trip);
  return (
    <>
      <TextField label={t('Hotel name')} {...form.text('name')} placeholder="Nest Hotel Myeongdong" />
      <FieldRow>
        <DateField label={t('Check in')} {...form.when('date')} {...days} />
        <DateField label={t('at')} {...form.when('time')} mode="time" placeholder="15:00" />
      </FieldRow>
      <FieldRow>
        <DateField
          label={t('Check out')}
          {...form.when('endDate')}
          min={form.state.date ?? trip.startDate}
          max={trip.endDate}
        />
        <DateField label={t('at')} {...form.when('endTime')} mode="time" placeholder="11:00" />
      </FieldRow>

      {children}

      <Address form={form} />
      <FieldRow>
        <TextField half label={t('Room')} {...form.text('room')} placeholder="704 · Twin" />
        <TextField
          half
          label={t('Phone')}
          {...form.text('phone')}
          placeholder="+81 3-6455-2101"
          keyboardType="phone-pad"
        />
      </FieldRow>
      <Confirmation form={form} />
    </>
  );
}

function PlaceFields({ trip, form, children }: FieldsProps) {
  const t = useT();
  const days = useTripDays(trip);
  return (
    <>
      <TextField label={t('Place name')} {...form.text('name')} placeholder="Gwangjang Market" />
      <FieldRow>
        <DateField label={t('Date')} {...form.when('date')} {...days} />
        <DateField label={t('Time')} {...form.when('time')} mode="time" placeholder="—" />
      </FieldRow>

      {children}

      <Address form={form} />
      <TextField label={t('Opening hours')} {...form.text('openingHours')} placeholder="06:00 – 17:00" />
      <TextField
        label={t('Website or link')}
        hint={t("The place's site, a booking page, or a maps link.")}
        {...form.text('url')}
        placeholder="tabelog.com/tokyo/…"
        keyboardType="url"
        autoCapitalize="none"
        autoCorrect={false}
      />
    </>
  );
}

/** The fields of each kind of item, in the order they are filled in. */
export const ITEM_FIELDS: Record<FormKind, (props: FieldsProps) => ReactNode> = {
  flight: TransitFields,
  train: TransitFields,
  stay: StayFields,
  place: PlaceFields,
};
