import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/atoms/button';
import { Text } from '@/components/atoms/text';
import { CurrencyPicker } from '@/components/molecules/currency-picker';
import { DateField } from '@/components/molecules/date-field';
import { FieldRow, TextField } from '@/components/molecules/field';
import { CompanionsField } from '@/components/organisms/people/companions-field';
import { DestinationsField } from '@/components/organisms/trip/destinations-field';
import { FeatureChecks, KindPicker } from '@/components/organisms/trip/kind-picker';
import { FormScreen } from '@/components/templates/form-screen';
import { isDatabaseAvailable } from '@/db';
import { createTrip, type NewDestination } from '@/db/queries/trips';
import type { EventKind } from '@/db/schema';
import { DEFAULT_CURRENCY } from '@/lib/currencies';
import { toISODate } from '@/lib/date';
import { EVENT_KINDS, type Feature } from '@/lib/features';
import { useT } from '@/lib/i18n';
import { useProfile } from '@/lib/profile';
import { trySave } from '@/lib/save';

export default function NewEvent() {
  const t = useT();
  const { profile } = useProfile();
  const [kind, setKind] = useState<EventKind>('trip');
  const [features, setFeatures] = useState<readonly Feature[]>(EVENT_KINDS.trip.features);
  const [title, setTitle] = useState('');
  const [startDate, setStartDate] = useState<string | null>(null);
  const [endDate, setEndDate] = useState<string | null>(null);
  const [destinations, setDestinations] = useState<NewDestination[]>([]);
  const [companions, setCompanions] = useState<string[]>([]);
  const [companionDraft, setCompanionDraft] = useState('');
  // Null until you pick one: then the event starts with your default.
  const [pickedCurrency, setPickedCurrency] = useState<string | null>(null);
  const defaultCurrency = profile?.currency ?? DEFAULT_CURRENCY;
  const baseCurrency = pickedCurrency ?? defaultCurrency;

  // Only a trip has more than one day. A day plan or a hangout is today, until you pick another day.
  const oneDay = kind !== 'trip';
  const day = startDate ?? (kind === 'costs' ? null : toISODate(new Date()));
  const withDestinations = kind === 'trip' && features.includes('timeline');

  // A typed name that is not added yet would be lost, so it blocks Create.
  const waitingName = companionDraft.trim();
  const canSave = isDatabaseAvailable && title.trim().length > 0 && !waitingName;

  const save = () => {
    if (!canSave) return;
    trySave(() => {
      const tripId = createTrip({
        title: title.trim(),
        kind,
        features,
        startDate: oneDay ? day : startDate,
        endDate: oneDay ? day : endDate,
        baseCurrency,
        destinations: withDestinations ? destinations.filter((stop) => stop.name.trim().length > 0) : [],
        companions,
        selfName: profile?.name,
        selfPhoto: profile?.photo,
      });
      // Straight into the event you just made, and replace so Back returns to the list.
      router.replace(`/trip/${tripId}`);
    });
  };

  return (
    <FormScreen
      contentClassName="gap-5.5 pt-6"
      footer={
        <>
          {waitingName ? (
            <Text variant="caption" className="text-center">
              {t('“{name}” is not added yet. Tap Add, or clear the box.', { name: waitingName })}
            </Text>
          ) : null}
          <Button size="block" onPress={save} disabled={!canSave}>
            <Text>{t('Create event')}</Text>
          </Button>
        </>
      }
    >
      <View className="gap-1.25">
        <Text variant="page">{t('New event')}</Text>
        <Text variant="muted">{t('Pick what it is, then check what you need.')}</Text>
      </View>

      <View className="gap-3.5">
        <KindPicker
          value={kind}
          onChange={(next) => {
            setKind(next);
            setFeatures(EVENT_KINDS[next].features);
          }}
        />
        <FeatureChecks value={features} onChange={setFeatures} />
      </View>

      <TextField
        label={t('Event name')}
        value={title}
        onChangeText={setTitle}
        placeholder={t(EVENT_KINDS[kind].example)}
      />

      {oneDay ? (
        <FieldRow>
          <DateField
            label={t('Date')}
            value={day}
            onChange={(date) => {
              setStartDate(date);
              // Back on Trip, an old end could be before this day.
              setEndDate(null);
            }}
          />
        </FieldRow>
      ) : (
        <FieldRow>
          <DateField label={t('Start')} value={startDate} onChange={setStartDate} max={endDate} />
          <DateField label={t('End')} value={endDate} onChange={setEndDate} min={startDate} />
        </FieldRow>
      )}

      {withDestinations ? (
        <DestinationsField
          destinations={destinations}
          tripStart={startDate}
          tripEnd={endDate}
          onChange={setDestinations}
        />
      ) : null}

      <CompanionsField
        names={companions}
        draft={companionDraft}
        onNames={setCompanions}
        onDraft={setCompanionDraft}
      />

      {features.includes('expenses') ? (
        <View className="gap-1.75">
          <CurrencyPicker
            label={t('Show totals in')}
            value={baseCurrency}
            onChange={setPickedCurrency}
            recent={[defaultCurrency]}
          />
          <Text variant="caption">
            {t('For everyone in this event. You can still add expenses in any currency, but this cannot be changed later.')}
          </Text>
        </View>
      ) : null}

      {isDatabaseAvailable ? null : (
        <Text variant="muted">
          {t('The database is unavailable on web — run on iOS or Android to create an event.')}
        </Text>
      )}
    </FormScreen>
  );
}
