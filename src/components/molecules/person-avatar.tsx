import { Avatar, type AvatarSize } from '@/components/atoms/avatar';
import { Chip } from '@/components/atoms/chip';
import type { Person } from '@/db/schema';
import { useT } from '@/lib/i18n';
import { displayNameOf, nameOrYou } from '@/lib/person';

type Who = {
  /** Without one it is someone who is no longer on the event: '?'. */
  person: Person | undefined;
  /** Their place in the event's people. It picks the colour. */
  index: number;
};

/** The face of someone on an event. */
export function PersonAvatar({
  person,
  index,
  ...look
}: Who & { size?: AvatarSize; className?: string; textClassName?: string }) {
  return <Avatar index={index} name={person ? displayNameOf(person) : ''} photo={person?.avatarUri} {...look} />;
}

/** Someone's face and name. With `onPress` you pick them. */
export function PersonChip({
  person,
  index,
  selected,
  onPress,
}: Who & { selected?: boolean; onPress?: () => void }) {
  const t = useT();
  return (
    <Chip
      size="picture"
      look={onPress ? 'well' : 'card'}
      selected={selected}
      onPress={onPress}
      label={nameOrYou(t, person)}
      left={<PersonAvatar person={person} index={index} size="xs" />}
    />
  );
}
