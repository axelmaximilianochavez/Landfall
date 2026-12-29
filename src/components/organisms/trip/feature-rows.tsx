import { Toggle } from '@/components/atoms/toggle';
import { Row, Rows } from '@/components/molecules/rows';
import { TripConfirm } from '@/components/organisms/trip/trip-confirm';
import type { FullTrip } from '@/db/queries/trip';
import { setFeature } from '@/db/queries/trips';
import { useAsking } from '@/hooks/use-asking';
import { FEATURE_LOOK, FEATURES, featureOn, featureUsed, type Feature } from '@/lib/features';
import { useT } from '@/lib/i18n';
import { trySave } from '@/lib/save';
import { friendsOn } from '@/lib/trip-friends';

/** Turns the parts of an event on and off. One with something in it stays on. */
export function FeatureRows({ trip }: { trip: FullTrip }) {
  const t = useT();
  const change = useAsking<{ feature: Feature; on: boolean }>();
  const { feature: asked, on: turnOn } = change.about ?? { feature: 'timeline', on: false };
  const name = t(FEATURE_LOOK[asked].label);

  return (
    <>
      <Rows>
        {FEATURES.map((feature) => {
          const { icon, tint, label, caption } = FEATURE_LOOK[feature];
          const used = featureUsed(trip, feature);
          return (
            <Row
              key={feature}
              icon={icon}
              tint={tint}
              label={t(label)}
              caption={used ? t('In use. To turn it off, remove everything in it first.') : t(caption)}
              right={
                <Toggle
                  on={featureOn(trip, feature)}
                  disabled={used}
                  label={t(label)}
                  onChange={(on) => {
                    if (friendsOn(trip.people).length) change.ask({ feature, on });
                    else trySave(() => setFeature(trip.id, feature, on));
                  }}
                />
              }
            />
          );
        })}
      </Rows>
      <TripConfirm
        visible={change.open}
        people={trip.people}
        action="change"
        title={turnOn ? t('Turn on {name}?', { name }) : t('Turn off {name}?', { name })}
        confirmLabel={turnOn ? t('Turn on') : t('Turn off')}
        cancelLabel={t('Cancel')}
        onCancel={change.close}
        onConfirm={() => {
          trySave(() => setFeature(trip.id, asked, turnOn));
          change.close();
        }}
      />
    </>
  );
}
