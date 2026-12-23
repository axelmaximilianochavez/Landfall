import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import type { Person } from '@/db/schema';
import { everyoneNote } from '@/lib/trip-friends';

/** Asks before something on a trip changes or goes away, and says who else it affects. */
export function TripConfirm({
  people,
  ...dialog
}: Omit<React.ComponentProps<typeof ConfirmDialog>, 'note'> & { people: Person[] }) {
  return <ConfirmDialog {...dialog} note={everyoneNote(people)} />;
}

type Asked = { visible: boolean; people: Person[]; onConfirm: () => void; onCancel: () => void };

/** Before an edit is saved. */
export function SaveChangesDialog({ name, ...asked }: Asked & { name: string }) {
  return (
    <TripConfirm
      action="change"
      title={`Save changes to ${name}?`}
      confirmLabel="Save changes"
      cancelLabel="Keep editing"
      {...asked}
    />
  );
}

/** Before a photo is removed. `later`: it goes when the form is saved, not now. */
export function RemovePhotoDialog({ later, ...asked }: Asked & { later?: boolean }) {
  return (
    <TripConfirm
      title="Remove this photo?"
      message={`${later ? 'It goes away when you save your changes.' : 'This cannot be undone.'} Copies already saved in a gallery stay there.`}
      confirmLabel="Remove photo"
      {...asked}
    />
  );
}

/** Before an expense is deleted. */
export function DeleteExpenseDialog({ name, ...asked }: Asked & { name: string }) {
  return (
    <TripConfirm
      title={`Delete ${name}?`}
      message="It comes off the totals and balances. This cannot be undone."
      confirmLabel="Delete expense"
      {...asked}
    />
  );
}
