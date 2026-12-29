import { z } from 'zod';

const words = z.object({ text: z.string() }).optional();

/** Google's suggestions while you type. With none, it answers `{}`. */
export const suggestionsAnswer = z.object({
  suggestions: z
    .array(
      z.object({
        placePrediction: z
          .object({
            placeId: z.string(),
            text: words,
            structuredFormat: z.object({ mainText: words, secondaryText: words }).optional(),
          })
          .optional(),
      })
    )
    .default([]),
});

/** One place from Google, with only the fields we ask for. */
export const placeAnswer = z.object({
  id: z.string().optional(),
  formattedAddress: z.string().optional(),
  location: z.object({ latitude: z.number(), longitude: z.number() }),
});

export type Suggestion = {
  placeId: string;
  /** 'Gwangjang Market' */
  mainText: string;
  /** '88 Changgyeonggung-ro, Jongno District, Seoul' */
  secondaryText: string;
};
