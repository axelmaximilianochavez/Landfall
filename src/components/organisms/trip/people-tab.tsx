import { useState } from 'react';
import { View } from 'react-native';

import { Text } from '@/components/atoms/text';
import { InviteLinkCard } from '@/components/organisms/people/invite-link-card';
import { PersonRow } from '@/components/organisms/people/person-row';
import { PersonSheet } from '@/components/organisms/people/person-sheet';
import { invitePerson, markInvited, type FullTrip } from '@/db/queries/trip';
import { useT } from '@/lib/i18n';
import { trySave } from '@/lib/save';
import { isCreator } from '@/lib/trip-friends';

/** The People tab: who is in the event, and how to invite more. */
export function PeopleTab({ trip }: { trip: FullTrip }) {
  const t = useT();
  // Id of the person whose invite sheet is open, or null when closed.
  const [invitingId, setInvitingId] = useState<string | null>(null);

  return (
    <View className="gap-4">
      <View className="gap-0.75">
        <Text variant="h2">{t('People')}</Text>
        <Text variant="muted">
          {trip.lockedAt
            ? t('The plan is locked. Everyone here can still log spend.')
            : t('Everyone here can add and change things.')}
        </Text>
      </View>

      <View className="gap-2">
        {trip.people.map((person, index) => (
          <PersonRow
            key={person.id}
            person={person}
            isCreator={isCreator(trip, person)}
            index={index}
            onInvite={() => setInvitingId(person.id)}
          />
        ))}
      </View>

      <InviteLinkCard tripId={trip.id} tripTitle={trip.title} />

      <PersonSheet
        visible={!!invitingId}
        person={trip.people.find((person) => person.id === invitingId)}
        tripId={trip.id}
        tripTitle={trip.title}
        onCancel={() => setInvitingId(null)}
        onSent={(email) => {
          if (invitingId) trySave(() => (email ? invitePerson(invitingId, email) : markInvited(invitingId)));
          setInvitingId(null);
        }}
      />
    </View>
  );
}
