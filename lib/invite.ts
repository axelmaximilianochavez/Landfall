/**
 * Invite links.
 *
 * The token is random and made by the server (trip_invites), so it is the
 * secret in the link: a trip id alone opens nothing.
 *
 * Chat apps only make https links tappable, so the link goes to a small page
 * on axelchavez.com, which opens the app at landfall://j/<token>
 * (app/j/[code].tsx). The page lives in the portfolio repo.
 */
export const INVITE_PAGE = 'https://axelchavez.com/landfall/join';

/** What gets copied and shared. */
export function inviteUrl(token: string): string {
  return `${INVITE_PAGE}?t=${token}`;
}

/** The text sent with a link: by Share, WhatsApp or email. */
export function inviteMessage(tripTitle: string, token: string): string {
  return `Join "${tripTitle}" on Landfall: ${inviteUrl(token)}`;
}

/** What the invite card shows: the link without https://. */
export function inviteLabel(token: string): string {
  return inviteUrl(token).replace(/^https:\/\//, '');
}

/** The token in a scanned QR code, or null when it is not an invite. */
export function inviteTokenFrom(text: string): string | null {
  const start = [`${INVITE_PAGE}?t=`, 'landfall://j/'].find((prefix) => text.startsWith(prefix));
  const token = start ? text.slice(start.length).trim() : '';
  return isInviteToken(token) ? token : null;
}

/** Tokens are UUIDs. Anything else is a broken or cut-off link. */
export function isInviteToken(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}
