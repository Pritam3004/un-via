import { useSyncExternalStore } from 'react';

const subscribe = (l: () => void) => { addEventListener('hashchange', l); return () => removeEventListener('hashchange', l); };
/** The current `location.hash`; the component re-renders when it changes. */
export const useHash = () => useSyncExternalStore(subscribe, () => location.hash);
export const go = (path: string) => { location.hash = '#' + path; };
