import { useState } from 'react';

import { TripConfirm } from '@/components/trip-confirm';
import { Row, Rows, Toggle } from '@/components/ui/rows';
import type { FullTrip } from '@/db/queries/trip';
import { setFeature } from '@/db/queries/trips';
import { FEATURE_LOOK, FEATURES, featureOn, featureUsed, type Feature } from '@/lib/features';
import { useT } from '@/lib/i18n';
import { friendsOn } from '@/lib/trip-friends';

/** Turns the parts of an event on and off. One with something in it stays on. */
export function FeatureRows({ trip }: { trip: FullTrip }) {
  const t = useT();
  // `open` on its own, so the words stay while the pop-up fades out.
  const [asked, setAsked] = useState<{ feature: Feature; on: boolean; open: boolean }>({
    feature: 'timeline',
    on: false,
    open: false,
  });
  const close = () => setAsked({ ...asked, open: false });
  const name = t(FEATURE_LOOK[asked.feature].label);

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
                    if (friendsOn(trip.people).length) setAsked({ feature, on, open: true });
                    else setFeature(trip.id, feature, on);
                  }}
                />
              }
            />
          );
        })}
      </Rows>
      <TripConfirm
        visible={asked.open}
        people={trip.people}
        action="change"
        title={asked.on ? t('Turn on {name}?', { name }) : t('Turn off {name}?', { name })}
        confirmLabel={asked.on ? t('Turn on') : t('Turn off')}
        cancelLabel={t('Cancel')}
        onCancel={close}
        onConfirm={() => {
          setFeature(trip.id, asked.feature, asked.on);
          close();
        }}
      />
    </>
  );
}
