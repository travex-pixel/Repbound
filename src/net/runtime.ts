// A one-slot registry so UI components can reach the outbox and storage that bootRuntime() created, without this
// feature owning boot code. The shell calls setNetRuntime() once after bootRuntime(); until then upload is unavailable.
import type { StorageLike } from '../core/save/store';
import type { Outbox } from '../state/outbox';

export interface NetRuntime { outbox: Outbox; storage: StorageLike }
let current: NetRuntime | null = null;
export const setNetRuntime = (r: NetRuntime | null): void => { current = r; };
export const getNetRuntime = (): NetRuntime | null => current;
