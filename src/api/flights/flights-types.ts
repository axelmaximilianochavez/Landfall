import { z } from 'zod';

const text = z.string().nullish();
const time = z.object({ utc: text, local: text }).nullish();

const end = z.object({
  airport: z.object({
    iata: text,
    name: text,
    municipalityName: text,
    countryCode: text,
    location: z.object({ lat: z.number(), lon: z.number() }).nullish(),
  }),
  scheduledTime: time,
  revisedTime: time,
  predictedTime: time,
  terminal: text,
  gate: text,
});

const flight = z.object({
  number: z.string(),
  status: text,
  departure: end,
  arrival: end,
  aircraft: z.object({ model: text }).nullish(),
  airline: z.object({ name: text }).nullish(),
  greatCircleDistance: z.object({ km: z.number() }).nullish(),
});

/** What AeroDataBox answers, only the parts we use. All of it: https://doc.aerodatabox.com */
export const flightsAnswer = z.array(flight);
export type FlightAnswer = z.infer<typeof flight>;
/** The departure or the arrival. */
export type FlightEnd = z.infer<typeof end>;

/** One flight leg, flattened into what the form and the detail screen need. */
export type FlightInfo = {
  number: string;
  airline: string | null;
  aircraft: string | null;
  distanceKm: number | null;
  status: string | null;

  fromIata: string | null;
  fromName: string | null;
  fromCity: string | null;
  fromCountry: string | null;
  fromTerminal: string | null;
  fromGate: string | null;
  fromLat: number | null;
  fromLon: number | null;
  /** Local wall-clock at the airport, 'YYYY-MM-DD' and 'HH:MM'. */
  departDate: string | null;
  departTime: string | null;

  toIata: string | null;
  toName: string | null;
  toCity: string | null;
  toCountry: string | null;
  toTerminal: string | null;
  toGate: string | null;
  toLat: number | null;
  toLon: number | null;
  arriveDate: string | null;
  arriveTime: string | null;

  /**
   * Live revisions, kept apart from the scheduled times above.
   *
   * The plan is built on the schedule; a revised or predicted time is what is
   * happening today. Folding them together would make the itinerary's own
   * duration drift every time the flight is delayed.
   */
  departRevisedTime: string | null;
  arriveRevisedTime: string | null;

  /** Minutes in the air on the schedule, from UTC so timezones cannot skew it. */
  durationMinutes: number | null;
  checkedAt: string;
};
