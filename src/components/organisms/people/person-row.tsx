import { View } from 'react-native';

import { Text } from '@/components/atoms/text';
import { TextButton } from '@/components/atoms/text-button';
import { PersonAvatar } from '@/components/molecules/person-avatar';
import type { Person } from '@/db/schema';
import { formatRelativeTime } from '@/lib/date';
import { useT, type T } from '@/lib/i18n';
import { displayNameOf, inviteStatusOf } from '@/lib/person';
import { cn } from '@/lib/utils';

/**
 * One person on the event. The card's treatment carries the invite state:
 * a solid card is someone who is really here, a dashed one is an invite
 * still in the air.
 */
export function PersonRow({
  person,
  isCreator,
  index,
  onInvite,
}: {
  person: Person;
  /** They created the event. */
  isCreator: boolean;
  index: number;
  /** Sends the invite, the first time or again. */
  onInvite: () => void;
}) {
  const t = useT();
  const status = inviteStatusOf(person);
  const pending = status === 'pending';

  return (
    <View
      className={cn(
        'flex-row items-center gap-3.5 rounded-lg p-4',
        pending ? 'border-input border border-dashed' : 'bg-card'
      )}
    >
      <PersonAvatar
        person={person}
        index={index}
        size="lg"
        className={cn(pending && 'bg-well')}
        textClassName={cn(pending && 'text-subtle')}
      />

      <View className="flex-1 gap-0.5">
        <Text variant="subtitle" numberOfLines={1} className={cn(pending && 'text-muted-foreground')}>
          {displayNameOf(person)}
        </Text>
        <Text variant="caption" numberOfLines={1}>
          {describe(t, person, isCreator)}
        </Text>
      </View>

      {isCreator ? <Text variant="eyebrow">{t('OWNER')}</Text> : null}

      {pending || (status === 'none' && !person.isSelf) ? (
        <TextButton
          variant="default"
          className={cn('font-body-medium text-sm', pending && 'text-muted-foreground')}
          onPress={onInvite}
        >
          {pending ? t('Resend') : t('Send')}
        </TextButton>
      ) : null}
    </View>
  );
}

/** Who they are here: you, someone who joined, or an invite and when it was sent. */
function describe(t: T, person: Person, isCreator: boolean): string {
  if (person.isSelf) return isCreator ? t('You · created the event') : t('You');
  switch (inviteStatusOf(person)) {
    case 'accepted':
      return t('In this event');
    case 'pending':
      return person.invitedAt
        ? t('Invited {ago}', { ago: formatRelativeTime(t, person.invitedAt) })
        : t('Invite sent');
    case 'none':
      return t('Not invited yet');
  }
}
