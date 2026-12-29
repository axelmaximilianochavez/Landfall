import { Pressable, View } from 'react-native';

import type { FlightInfo } from '@/api/flights/flights-types';
import { Button } from '@/components/atoms/button';
import { Text } from '@/components/atoms/text';
import type { ItemFormModel } from '@/hooks/use-item-form';
import { formatMinutes } from '@/lib/date';
import { useT } from '@/lib/i18n';
import { flightAirports, flightFacts } from '@/lib/item-text';

/** Fills in the flight from its number and date. */
export function FlightLookup({ form }: { form: ItemFormModel }) {
  const t = useT();
  const { lookup, from, to } = form.state;
  return (
    <View className="gap-2">
      <Button variant="outline" size="block" onPress={form.lookUp} disabled={!form.canLookUp}>
        <Text>{form.lookingUp ? t('Looking up…') : t('Look up flight')}</Text>
      </Button>

      {form.lookupProblem ? <Text variant="error">{form.lookupProblem}</Text> : null}

      {form.legs.length ? (
        <>
          <Text variant="caption">
            {t('{n} legs share that number — pick the one you are on.', { n: form.legs.length })}
          </Text>
          {form.legs.map((leg, index) => (
            <LegButton key={`${leg.fromIata}-${leg.toIata}-${index}`} leg={leg} onPress={() => form.pickLeg(leg)} />
          ))}
        </>
      ) : null}

      {lookup?.lookedUpAt ? (
        <View className="bg-transit-muted gap-0.75 rounded-md p-3">
          <Text variant="eyebrow" className="text-transit-strong">
            {t('FOUND FROM FLIGHT NUMBER')}
          </Text>
          <Text variant="bodySm" className="text-transit-strong">
            {flightFacts(t, lookup)}
          </Text>
          <Text variant="bodySm" className="text-transit-strong">
            {flightAirports(lookup, from, to)}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

function LegButton({ leg, onPress }: { leg: FlightInfo; onPress: () => void }) {
  const t = useT();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      className="bg-card flex-row items-center justify-between gap-3 rounded-md p-4 active:opacity-80"
    >
      <View className="gap-0.5">
        <Text variant="subtitle">
          {leg.fromIata} → {leg.toIata}
        </Text>
        <Text variant="caption">
          {leg.departTime} – {leg.arriveTime} · {leg.aircraft ?? t('aircraft n/a')}
        </Text>
      </View>
      <Text variant="eyebrow">{formatMinutes(t, leg.durationMinutes) ?? ''}</Text>
    </Pressable>
  );
}
