import { z } from 'zod';

/** One page of a download. The rest of a row is checked with its table (tables.ts). */
export const changedRows = z.array(z.looseObject({ id: z.string(), server_updated_at: z.string() }));
export type ChangedRow = z.infer<typeof changedRows>[number];

/** Rows of trip_members: the events you are in. */
export const memberRows = z.array(z.object({ trip_id: z.string() }));

/** The inbox, newest first (my_inbox in *_inbox.sql). */
export const noticesAnswer = z.array(
  z.object({
    id: z.number(),
    at: z.string(),
    seen: z.boolean(),
    /** What happened, like 'expense_added'. A newer server may send one we do not know. */
    what: z.string(),
    /** Who did it. */
    who: z.string().nullable(),
    event: z.string(),
    /** Null when the event is deleted. */
    event_id: z.string().nullable(),
    /** How many things it is about, and the names of the first ones. */
    count: z.number(),
    names: z.array(z.string()),
    /** The expense or item a tap opens, when there is just one. */
    thing: z.string().nullable(),
    /** The friend's own words, when they ask you to pay. */
    message: z.string().nullable(),
  })
);
/** One line of the inbox. */
export type Notice = z.infer<typeof noticesAnswer>[number];

/** What the uploaded photos of your events take in the cloud (*_photo_space.sql). */
export const photoSpace = z.object({ photos: z.number(), bytes: z.number() });
export type PhotoSpace = z.infer<typeof photoSpace>;
