import { Pressable, View } from 'react-native';

import { PersonAvatar } from '@/components/ui/avatar-stack';
import { Text } from '@/components/ui/text';
import type { Person } from '@/db/schema';
import { formatRelativeTime } from '@/lib/date';
import { useT } from '@/lib/i18n';
import { displayNameOf, initialOfPerson, inviteStatusOf } from '@/lib/person';
import { cn } from '@/lib/utils';

/**
 * One person on the trip. The card's treatment carries the invite state:
 * a solid card is someone who is really here, a dashed one is an invite
 * still in the air.
 */
export function PersonRow({
  person,
  isCreator,
  index,
  onSend,
  onResend,
}: {
  person: Person;
  /** They created the trip. */
  isCreator: boolean;
  index: number;
  onSend: () => void;
  onResend: () => void;
}) {
  const t = useT();
  const status = inviteStatusOf(person);
  const pending = status === 'pending';
  const name = displayNameOf(person);

  const subtitle = person.isSelf
    ? isCreator
      ? t('You · created the event')
      : t('You')
    : pending
      ? person.invitedAt
        ? t('Invited {ago}', { ago: formatRelativeTime(t, person.invitedAt) })
        : t('Invite sent')
      : status === 'accepted'
        ? t('In this event')
        : t('Not invited yet');

  return (
    <View
      className={cn(
        'flex-row items-center gap-[14px] rounded-lg p-4',
        pending ? 'border-input border border-dashed' : 'bg-card'
      )}
    >
      <PersonAvatar
        index={index}
        initial={initialOfPerson(person)}
        photo={person.avatarUri}
        size={42}
        fontSize={16}
        className={cn(pending && 'bg-well')}
        textClassName={cn(pending && 'text-subtle')}
      />

      <View className="flex-1 gap-[2px]">
        <Text variant="subtitle" numberOfLines={1} className={cn(pending && 'text-muted-foreground')}>
          {name}
        </Text>
        <Text variant="caption" numberOfLines={1}>
          {subtitle}
        </Text>
      </View>

      {isCreator ? <Text variant="monoSm">{t('OWNER')}</Text> : null}

      {!person.isSelf && status === 'none' ? (
        <Pressable onPress={onSend} accessibilityRole="button" hitSlop={8}>
          <Text className="font-body-medium text-foreground text-[14px]">{t('Send')}</Text>
        </Pressable>
      ) : null}

      {pending ? (
        <Pressable onPress={onResend} accessibilityRole="button" hitSlop={8}>
          <Text className="font-body-medium text-muted-foreground text-[14px]">{t('Resend')}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}
