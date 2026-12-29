import { z } from 'zod';

/** A row of trip_invites. */
export const inviteRow = z.object({ token: z.string(), expires_at: z.string() });

/** What an invite link shows before you join (public.invite_preview). */
export const invitePreview = z
  .object({
    trip_id: z.string(),
    title: z.string(),
    start_date: z.string().nullable(),
    end_date: z.string().nullable(),
    /** People on the trip. `linked`: they have an account. */
    people: z.array(z.object({ id: z.string(), name: z.string(), linked: z.boolean() })),
  })
  .transform(({ trip_id, title, start_date, end_date, people }) => ({
    tripId: trip_id,
    title,
    startDate: start_date,
    endDate: end_date,
    people,
  }));
export type InvitePreview = z.infer<typeof invitePreview>;

/** public.join_trip answers with the id of the trip. */
export const joinedTrip = z.string();
