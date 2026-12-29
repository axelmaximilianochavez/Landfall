import { unavailable } from '../unavailable';

export type { NewDestination, NewTripInput, TripsResult, TripWithPeople } from './trips';

type Native = typeof import('./trips');

/** No database on web (see db/client.web.ts), so there are never any trips. */
export const useTrips: Native['useTrips'] = () => ({ data: [] });

export const createTrip: Native['createTrip'] = unavailable;
export const deleteTrip: Native['deleteTrip'] = unavailable;
export const setTripAlbum: Native['setTripAlbum'] = unavailable;
export const setTripLock: Native['setTripLock'] = unavailable;
export const setFeature: Native['setFeature'] = unavailable;
