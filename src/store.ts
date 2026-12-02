import { Profile } from './data';
export interface Prefs { profile: Profile; hand: 'right' | 'left'; size: 's' | 'm' | 'l' }
const KEY = 'via.prefs.v1', SKEY = 'via.session.v1';
const read = <T>(st: Storage | undefined, k: string, d: T): T => { try { return { ...d, ...JSON.parse(st?.getItem(k) ?? '{}') }; } catch { return d; } };
// Preferences stay on this device only (localStorage). Start/destination stay in this tab only (sessionStorage). Nothing is sent anywhere.
export const prefs: Prefs = read(localStorage, KEY, { profile: 'standard', hand: 'right', size: 'm' });
export const sel = read(sessionStorage, SKEY, { from: '', to: '' });
export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(prefs)); sessionStorage.setItem(SKEY, JSON.stringify(sel)); } catch { /* private mode: ignore */ }
  document.documentElement.dataset.size = prefs.size; document.documentElement.dataset.hand = prefs.hand;
}
