import { useRef, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import ReanimatedSwipeable, {
  SwipeDirection,
  type SwipeableMethods,
} from 'react-native-gesture-handler/ReanimatedSwipeable';

import { Icon } from '@/components/atoms/icon';
import { Text } from '@/components/atoms/text';
import { haptics } from '@/lib/haptics';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { RADIUS } from '@/theme/tokens';

/** Width of the panel behind a card. Swiping past half of it runs the action. */
const ACTION_WIDTH = 96;
/** One action per swipe: a second one this soon is ignored. */
const PAUSE_MS = 800;

/**
 * A card you can open, or swipe: right to edit, left to delete. The panel
 * shows behind the card, inside the same round box. A long press edits too,
 * like on the timeline.
 */
export function SwipeRow({
  onOpen,
  onEdit,
  onDelete,
  children,
}: {
  onOpen: () => void;
  onEdit: () => void;
  onDelete: () => void;
  children: ReactNode;
}) {
  const t = useT();
  const swipeable = useRef<SwipeableMethods>(null);
  const lastRun = useRef(0);

  const run = (action: () => void) => {
    const now = Date.now();
    if (now - lastRun.current < PAUSE_MS) return;
    lastRun.current = now;
    haptics.press();
    swipeable.current?.close();
    action();
  };

  return (
    <ReanimatedSwipeable
      ref={swipeable}
      containerStyle={{ borderRadius: RADIUS.lg, overflow: 'hidden' }}
      overshootLeft={false}
      overshootRight={false}
      renderLeftActions={() => <ActionPanel kind="edit" />}
      renderRightActions={() => <ActionPanel kind="delete" />}
      // On release past half the panel, not when the slide ends: closing the
      // row here cancels the slide, so it never reports "open" a second time.
      onSwipeableWillOpen={(direction) => run(direction === SwipeDirection.RIGHT ? onEdit : onDelete)}
    >
      <Pressable
        onPress={onOpen}
        onLongPress={() => run(onEdit)}
        delayLongPress={500}
        accessibilityHint={t('Swipe right to edit, left to delete')}
        accessibilityActions={[
          { name: 'edit', label: t('Edit') },
          { name: 'delete', label: t('Delete') },
        ]}
        onAccessibilityAction={(event) => (event.nativeEvent.actionName === 'edit' ? onEdit() : onDelete())}
      >
        {children}
      </Pressable>
    </ReanimatedSwipeable>
  );
}

function ActionPanel({ kind }: { kind: 'edit' | 'delete' }) {
  const t = useT();
  const edit = kind === 'edit';
  return (
    <View
      style={{ width: ACTION_WIDTH }}
      className={cn('items-center justify-center gap-1', edit ? 'bg-ink' : 'bg-owed-muted')}
    >
      <Icon name={edit ? 'ant:edit' : 'ant:delete'} size="lg" color={edit ? 'inkForeground' : 'owedStrong'} />
      <Text variant="small" className={cn('font-body-semibold', edit ? 'text-ink-foreground' : 'text-owed-strong')}>
        {edit ? t('Edit') : t('Delete')}
      </Text>
    </View>
  );
}
