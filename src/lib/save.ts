import { logError } from './error';
import { createStore } from './store';

const failed = createStore(() => false);

/** Is "Could not save" open? See components/molecules/save-problem.tsx. */
export const useSaveFailed = failed.useValue;
export const closeSaveFailed = () => failed.set(false);

/**
 * Changes something in this phone's database, from a tap. When it fails, for
 * example because the phone is full, people see "Could not save". Gives back
 * false then, so a form can stay open with what you typed.
 */
export function trySave(change: () => void): boolean {
  try {
    change();
    return true;
  } catch (error) {
    logError(error, 'save');
    failed.set(true);
    return false;
  }
}
