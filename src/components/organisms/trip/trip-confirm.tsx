import { ConfirmDialog } from '@/components/molecules/confirm-dialog';
import type { Person } from '@/db/schema';
import { useT } from '@/lib/i18n';
import { everyoneNote } from '@/lib/trip-friends';

/** Asks before something on a trip changes or goes away, and says who else it affects. */
export function TripConfirm({
  people,
  ...dialog
}: Omit<React.ComponentProps<typeof ConfirmDialog>, 'note'> & { people: Person[] }) {
  const t = useT();
  return <ConfirmDialog {...dialog} note={everyoneNote(t, people)} />;
}

type Asked = { visible: boolean; people: Person[]; onConfirm: () => void; onCancel: () => void };

/** Before an edit is saved. */
export function SaveChangesDialog({ name, ...asked }: Asked & { name: string }) {
  const t = useT();
  return (
    <TripConfirm
      action="change"
      title={t('Save changes to {name}?', { name })}
      confirmLabel={t('Save changes')}
      cancelLabel={t('Keep editing')}
      {...asked}
    />
  );
}

/** Before a photo is removed. `later`: it goes when the form is saved, not now. */
export function RemovePhotoDialog({ later, ...asked }: Asked & { later?: boolean }) {
  const t = useT();
  return (
    <TripConfirm
      title={t('Remove this photo?')}
      message={
        later
          ? t('It goes away when you save your changes. Copies already saved in a gallery stay there.')
          : t('This cannot be undone. Copies already saved in a gallery stay there.')
      }
      confirmLabel={t('Remove photo')}
      {...asked}
    />
  );
}

/** Before an expense is deleted. */
export function DeleteExpenseDialog({ name, ...asked }: Asked & { name: string }) {
  const t = useT();
  return (
    <TripConfirm
      title={t('Delete {name}?', { name })}
      message={t('It comes off the totals and balances. This cannot be undone.')}
      confirmLabel={t('Delete expense')}
      {...asked}
    />
  );
}
