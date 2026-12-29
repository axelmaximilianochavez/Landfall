import { unavailable } from '../unavailable';

export type { FullTrip, NewItemInput, NewSegmentInput, TimelineItem, TripExpense, UpdateItemInput } from './trip';

type Native = typeof import('./trip');

/** No database on web (see db/client.web.ts), so no trip is ever found. */
export const useTrip: Native['useTrip'] = () => ({ trip: undefined });
export const isOnTrip: Native['isOnTrip'] = () => false;

export const createItem: Native['createItem'] = unavailable;
export const updateItem: Native['updateItem'] = unavailable;
export const updateItemDetails: Native['updateItemDetails'] = unavailable;
export const deleteItem: Native['deleteItem'] = unavailable;
export const addSegment: Native['addSegment'] = unavailable;
export const saveStops: Native['saveStops'] = unavailable;
export const invitePerson: Native['invitePerson'] = unavailable;
export const markInvited: Native['markInvited'] = unavailable;
