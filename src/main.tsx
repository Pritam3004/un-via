import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { loadContent, loadMapData, type Content, type MapData } from './data';
import ErrorBoundary from './ErrorBoundary';
import { go, useHash } from './router';
import { init, setSel } from './store';
import { Arrived, Home, MapScreen, NoRoute, Overview, PrefsView, Select, Step } from './views';

if (localStorage.getItem('via.debug')) { // diagnose window problems: localStorage.setItem('via.debug','1') in the console, reload
  const log = (e: Event) => console.log(`[via ${new Date().toISOString().slice(11, 23)}] ${e.type} visibility=${document.visibilityState} focus=${document.hasFocus()} size=${innerWidth}x${innerHeight} outer=${outerWidth}x${outerHeight}`);
  ['blur', 'focus', 'pagehide', 'pageshow', 'resize', 'beforeunload', 'hashchange', 'popstate'].forEach((t) => addEventListener(t, log)); document.addEventListener('visibilitychange', log);
  console.log('[via] display-mode standalone =', matchMedia('(display-mode: standalone)').matches);
}

const Message = ({ title, text, home = false }: { title: string; text: string; home?: boolean }) => (
  <main className="screen">
    <h1>{title}</h1><p>{text}</p>
    {home && <button type="button" className="btn primary" onClick={() => go('/')}>Home</button>}
  </main>
);

/** QR-code links: #/from/<room> sets the start, #/go/<from>/<to> opens a route. Both then move on to a normal screen. */
function QrLink({ c, from, to }: { c: Content; from: string; to?: string }) {
  useEffect(() => {
    const known = (id?: string) => !!id && c.rooms.some((r) => r.id === id);
    if (to === undefined) { if (known(from)) setSel({ from }); go('/'); }
    else if (known(from) && known(to)) { setSel({ from, to }); go('/step/0'); } else go('/');
  }, [c, from, to]);
  return null;
}

function Routes({ c, md }: { c: Content; md: MapData | null }) {
  const [, view, a, b] = useHash().slice(1).split('/').map(decodeURIComponent), n = Math.max(0, parseInt(a) || 0);
  switch (view) {
    case 'prefs': return <PrefsView />;
    case 'select': return <Select c={c} kind={a === 'to' ? 'to' : 'from'} />;
    case 'step': return <Step c={c} index={n} />;
    case 'map': return <Overview c={c} index={n} />;
    case 'arrived': return <Arrived c={c} />;
    case 'noroute': return <NoRoute />;
    case '3d': return <MapScreen c={c} md={md} index={n} />;
    case 'from': return <QrLink c={c} from={a} />;
    case 'go': return <QrLink c={c} from={a} to={b ?? ''} />;
    default: return <Home c={c} />;
  }
}

function App() {
  const hash = useHash(), [data, setData] = useState<{ c: Content; md: MapData | null } | 'error' | null>(null);
  useEffect(() => { Promise.all([loadContent(), loadMapData()]).then(([c, md]) => setData({ c, md }), () => setData('error')); }, []);
  if (data === 'error') return <Message title="Could not load routes" text="Check your connection and reload the page." />;
  if (!data) return null;
  return <ErrorBoundary key={hash} fallback={<Message home title="Something went wrong" text="Please go back to the start." />}><Routes {...{ c: data.c, md: data.md }} /></ErrorBoundary>;
}

init();
createRoot(document.getElementById('app')!).render(<StrictMode><App /></StrictMode>);
if ('serviceWorker' in navigator && import.meta.env.PROD) navigator.serviceWorker.register(import.meta.env.BASE_URL + 'sw.js').catch(() => {});
