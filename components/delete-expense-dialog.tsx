import { ConfirmDialog } from '@/components/ui/confirm-dialog';

/** Asks before deleting an expense. Shown while `expense` is set. */
export function DeleteExpenseDialog({
  expense,
  onConfirm,
  onCancel,
}: {
  expense: { description: string } | null;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <ConfirmDialog
      visible={!!expense}
      title={`Delete ${expense?.description ?? 'this expense'}?`}
      message="It comes off the totals and balances for everyone on this trip."
      confirmLabel="Delete expense"
      cancelLabel="Keep it"
      onConfirm={onConfirm}
      onCancel={onCancel}
    />
  );
}
