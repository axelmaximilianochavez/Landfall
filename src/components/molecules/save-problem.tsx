import { ConfirmDialog } from '@/components/molecules/confirm-dialog';
import { useT } from '@/lib/i18n';
import { closeSaveFailed, useSaveFailed } from '@/lib/save';

/** Says that a change could not be saved (trySave in lib/save.ts). Once, at the root of the app. */
export function SaveProblem() {
  const t = useT();
  // Made only when it is needed: the newest pop-up is on top, also over an open photo.
  if (!useSaveFailed()) return null;
  return (
    <ConfirmDialog
      visible
      icon="alert-circle-outline"
      title={t('Could not save')}
      message={t('Nothing changed. Your phone may be full: make some space and try again.')}
      cancelLabel={t('OK')}
      onCancel={closeSaveFailed}
    />
  );
}
