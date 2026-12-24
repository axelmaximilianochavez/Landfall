/** Web is a UI preview only: there is no account and no database (see lib/auth.web.ts). */
export async function deleteAccount(): Promise<void> {
  throw new Error('Not on web.');
}

export const restartApp = async () => window.location.reload();
