// AeroDataBox for the app, through RapidAPI: looks up a flight.
//
//   POST { number, date }   every leg with that number on that day, [] for none

import { fits, gateway, problem, readBody } from '../_shared/gateway.ts';

const HOST = 'aerodatabox.p.rapidapi.com';
const none = () => Response.json([]);

export default gateway({
  service: 'flights',
  secret: 'AERODATABOX_KEY',
  call: async (request, key) => {
    const { number, date } = await readBody(request);
    if (!fits(number, /^[A-Z0-9-]{2,10}$/) || !fits(date, /^\d{4}-\d{2}-\d{2}$/)) return null;
    // A flight plan can double the price. The rest we do not show.
    const parts = 'withAircraftImage=false&withLocation=false&withFlightPlan=false&dateLocalRole=Both';
    return new Request(`https://${HOST}/flights/number/${number}/${date}?${parts}`, {
      headers: { 'x-rapidapi-key': key, 'x-rapidapi-host': HOST },
    });
  },
  // 204 is what it answers when that number does not fly that day. The free plan
  // limits per second as well as per month: that is the 429.
  special: { 204: none, 404: none, 429: () => problem(503, 'busy') },
});
