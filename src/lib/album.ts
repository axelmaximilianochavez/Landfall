/**
 * Finds the link of a shared Google Photos album in a text. null: there is none.
 *
 * Only what this returns is saved or opened, because a friend's phone could
 * send any text. photos.google.com/album/… is left out: only its owner can open it.
 */
export function albumLink(text: string | null | undefined): string | null {
  return text?.match(SHARED_ALBUM)?.[0] ?? null;
}

const SHARED_ALBUM =
  /https:\/\/(?:photos\.app\.goo\.gl\/[\w-]+|photos\.google\.com\/(?:u\/\d+\/)?share\/[\w-]+(?:\?[\w=&%.-]+)?)/;
