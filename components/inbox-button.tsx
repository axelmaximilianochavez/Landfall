import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable } from 'react-native';

import { NewCount } from '@/components/ui/new-mark';
import { useInbox } from '@/db/sync/inbox';
import { useT } from '@/lib/i18n';
import { useColors } from '@/lib/theme';

/** The bell on the Events page, with how many lines are new. */
export function InboxButton() {
  const t = useT();
  const colors = useColors();
  const count = useInbox().filter((notice) => !notice.seen).length;
  return (
    <Pressable
      onPress={() => router.push('/inbox')}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={t('Notifications')}
      className="bg-card h-[40px] w-[40px] items-center justify-center rounded-full active:opacity-70"
    >
      <MaterialCommunityIcons name="bell-outline" size={21} color={colors.foreground} />
      <NewCount count={count} className="absolute -right-[5px] -top-[5px]" />
    </Pressable>
  );
}
