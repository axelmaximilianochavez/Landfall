import { z } from 'zod';

/** What public.send_feedback answers. */
export const feedbackResult = z.enum(['sent', 'too_many']);
