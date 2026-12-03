import { useSyncExternalStore } from 'react';
import type { Profile } from './data';

export interface Prefs { profile: Profile; hand: 'right' | 'left'; size: 's' | 'm' | 'l' }
export interface Sel { from: string; to: string }
interface State { prefs: Prefs; sel: Sel }

const KEY = 'via.prefs.v1', SKEY = 'via.session.v1';
const read = <T,>(st: Storage | undefined, k: string, d: T): T => { try { return { ...d, ...JSON.parse(st?.getItem(k) ?? '{}') }; } catch { return d; } };

// Preferences stay on this device only (localStorage). Start/destination stay in this tab only (sessionStorage). Nothing is sent anywhere.
let state: State = {
  prefs: read(localStorage, KEY, { profile: 'standard', hand: 'right', size: 'm' } as Prefs),
  sel: read(sessionStorage, SKEY, { from: '', to: '' }),
};
const listeners = new Set<() => void>();

function persist() {
  try { localStorage.setItem(KEY, JSON.stringify(state.prefs)); sessionStorage.setItem(SKEY, JSON.stringify(state.sel)); } catch { /* private mode: ignore */ }
  document.documentElement.dataset.size = state.prefs.size; document.documentElement.dataset.hand = state.prefs.hand;
}
/** Apply the saved text size and hand layout. Call once at start-up. */
export const init = persist;

export const getState = () => state;
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
const commit = (next: State) => { state = next; persist(); listeners.forEach((l) => l()); };

export const setPrefs = (p: Partial<Prefs>) => commit({ ...state, prefs: { ...state.prefs, ...p } });
export const setSel = (s: Partial<Sel>) => commit({ ...state, sel: { ...state.sel, ...s } });

/** Current preferences and start/destination; the component re-renders when either changes. */
export const useStore = () => useSyncExternalStore(subscribe, getState);
