import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CurrencyPicker } from '@/components/currency-picker';
import { FeatureChecks, KindPicker } from '@/components/kind-picker';
import { Button } from '@/components/ui/button';
import { DateField } from '@/components/ui/date-field';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { initialOf, PersonAvatar } from '@/components/ui/avatar-stack';
import { isDatabaseAvailable } from '@/db';
import { createTrip, type NewDestination } from '@/db/queries/trips';
import type { EventKind } from '@/db/schema';
import { toISODate } from '@/lib/date';
import { EVENT_KINDS, type Feature } from '@/lib/features';
import { useT } from '@/lib/i18n';
import { DEFAULT_CURRENCY } from '@/lib/money';
import { useProfile } from '@/lib/profile';

export default function NewEvent() {
  const t = useT();
  const [kind, setKind] = useState<EventKind>('trip');
  const [features, setFeatures] = useState<readonly Feature[]>(EVENT_KINDS.trip.features);
  const [title, setTitle] = useState('');
  const [startDate, setStartDate] = useState<string | null>(null);
  const [endDate, setEndDate] = useState<string | null>(null);
  const [destinations, setDestinations] = useState<NewDestination[]>([]);
  const [companions, setCompanions] = useState<string[]>([]);
  const [companionDraft, setCompanionDraft] = useState('');
  const { profile } = useProfile();
  // Null until you pick one: then the trip starts with your default.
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

  const patchDestination = (index: number, patch: Partial<NewDestination>) =>
    setDestinations((prev) => prev.map((d, i) => (i === index ? { ...d, ...patch } : d)));

  const addCompanion = () => {
    if (!waitingName) return;
    setCompanions((prev) => [...prev, waitingName]);
    setCompanionDraft('');
  };

  const save = () => {
    if (!canSave) return;
    const tripId = createTrip({
      title: title.trim(),
      kind,
      features,
      startDate: oneDay ? day : startDate,
      endDate: oneDay ? day : endDate,
      baseCurrency,
      destinations: withDestinations ? destinations.filter((d) => d.name.trim().length > 0) : [],
      companions,
      selfName: profile?.name,
      selfPhoto: profile?.photo,
    });
    // Straight into the event you just made, and replace so Back returns to the list.
    router.replace(`/trip/${tripId}`);
  };

  return (
    <SafeAreaView edges={['top', 'bottom']} className="bg-background flex-1">
      <KeyboardAvoidingView
        className="flex-1"
        behavior="padding"
      >
        <ScrollView contentContainerClassName="gap-[22px] px-5 pb-5 pt-6" keyboardShouldPersistTaps="handled">
          <View className="gap-[5px]">
            <Text variant="h1" className="text-[30px] leading-[30px]">
              {t('New event')}
            </Text>
            <Text variant="bodySm" className="text-muted-foreground text-[13.5px]">
              {t('Pick what it is, then check what you need.')}
            </Text>
          </View>

          <View className="gap-[14px]">
            <KindPicker
              value={kind}
              onChange={(next) => {
                setKind(next);
                setFeatures(EVENT_KINDS[next].features);
              }}
            />
            <FeatureChecks value={features} onChange={setFeatures} />
          </View>

          <View className="gap-[7px]">
            <Text variant="label">{t('Event name')}</Text>
            <Input value={title} onChangeText={setTitle} placeholder={t(EVENT_KINDS[kind].example)} />
          </View>

          <View className="flex-row gap-3">
            {oneDay ? (
              <DateField
                label={t('Date')}
                value={day}
                onChange={(date) => {
                  setStartDate(date);
                  // Back on Trip, an old end could be before this day.
                  setEndDate(null);
                }}
              />
            ) : (
              <>
                <DateField label={t('Start')} value={startDate} onChange={setStartDate} max={endDate} />
                <DateField label={t('End')} value={endDate} onChange={setEndDate} min={startDate} />
              </>
            )}
          </View>

          {withDestinations ? (
            <View className="gap-[9px]">
              <View className="gap-[3px]">
                <Text variant="label">{t('Destinations · in order')}</Text>
                <Text variant="caption">{t('A country, a city, or a single neighbourhood.')}</Text>
              </View>
              {destinations.map((destination, index) => (
                <View key={index} className="bg-card gap-3 rounded-md p-4">
                  <View className="flex-row items-center gap-3">
                    <Text variant="mono" className="text-subtle text-[11px]">
                      {String(index + 1).padStart(2, '0')}
                    </Text>
                    <Input
                      value={destination.name}
                      onChangeText={(name) => patchDestination(index, { name })}
                      placeholder={t('Tokyo')}
                      className="flex-1 border-0 bg-transparent px-0 py-0"
                    />
                    <Pressable
                      onPress={() => setDestinations((prev) => prev.filter((_, i) => i !== index))}
                      accessibilityRole="button"
                      accessibilityLabel={destination.name ? t('Remove {name}', { name: destination.name }) : t('Remove destination')}
                    >
                      <Text className="text-subtle text-[18px]">×</Text>
                    </Pressable>
                  </View>
                  <View className="flex-row gap-3">
                    <DateField
                      label={t('From (date)')}
                      value={destination.startDate ?? null}
                      onChange={(startDate) => patchDestination(index, { startDate })}
                      min={startDate}
                      max={endDate}
                    />
                    <DateField
                      label={t('To (date)')}
                      value={destination.endDate ?? null}
                      onChange={(endDate) => patchDestination(index, { endDate })}
                      min={destination.startDate ?? startDate}
                      max={endDate}
                    />
                  </View>
                </View>
              ))}
              <Pressable
                onPress={() => setDestinations((prev) => [...prev, { name: '' }])}
                accessibilityRole="button"
                className="border-input items-center rounded-md border border-dashed px-4 py-[14px] active:opacity-70"
              >
                <Text className="font-body-medium text-subtle text-[14px]">{t('+ Add destination')}</Text>
              </Pressable>
            </View>
          ) : null}

          <View className="gap-[9px]">
            <Text variant="label">{t("Who's coming")}</Text>
            {companions.length ? (
              <View className="flex-row flex-wrap gap-2">
                {companions.map((name, index) => (
                  <Pressable
                    key={`${name}-${index}`}
                    onPress={() => setCompanions((prev) => prev.filter((_, i) => i !== index))}
                    accessibilityRole="button"
                    accessibilityLabel={t('Remove {name}', { name })}
                    className="bg-well flex-row items-center gap-2 rounded-full py-[7px] pl-[7px] pr-[15px]"
                  >
                    <PersonAvatar index={index + 1} initial={initialOf(name)} size={24} fontSize={11} />
                    <Text className="font-body-medium text-[13.5px]">{name}</Text>
                  </Pressable>
                ))}
              </View>
            ) : null}
            <View className="flex-row gap-2">
              <Input
                value={companionDraft}
                onChangeText={setCompanionDraft}
                placeholder={t('Add someone')}
                className="flex-1"
                returnKeyType="done"
                onSubmitEditing={addCompanion}
              />
              <Button variant="outline" onPress={addCompanion} disabled={!waitingName}>
                <Text>{t('Add')}</Text>
              </Button>
            </View>
          </View>

          {features.includes('expenses') ? (
            <View className="gap-[7px]">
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

          {!isDatabaseAvailable ? (
            <Text variant="bodySm" className="text-muted-foreground">
              {t('The database is unavailable on web — run on iOS or Android to create an event.')}
            </Text>
          ) : null}
        </ScrollView>

        <View className="border-border bg-background/95 gap-2 border-t px-5 pb-4 pt-3">
          {waitingName ? (
            <Text variant="caption" className="text-center">
              {t('“{name}” is not added yet. Tap Add, or clear the box.', { name: waitingName })}
            </Text>
          ) : null}
          <Button size="block" onPress={save} disabled={!canSave}>
            <Text>{t('Create event')}</Text>
          </Button>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
