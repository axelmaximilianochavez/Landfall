import { unavailable } from '../unavailable';

export type { NewSettlementInput } from './settlement';

type Native = typeof import('./settlement');

export const recordSettlement: Native['recordSettlement'] = unavailable;
export const deleteSettlement: Native['deleteSettlement'] = unavailable;
