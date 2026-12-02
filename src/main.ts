import { loadContent, loadMapData } from './data';
import { sel, save } from './store';
import { arrived, home, mapScreen, mapView, prefsView, select, step } from './views';
import { el, go, show } from './ui';

if (localStorage.getItem('via.debug')) { // diagnose window problems: localStorage.setItem('via.debug','1') in the console, reload
  const log = (e: Event) => console.log(`[via ${new Date().toISOString().slice(11, 23)}] ${e.type} visibility=${document.visibilityState} focus=${document.hasFocus()} size=${innerWidth}x${innerHeight} outer=${outerWidth}x${outerHeight}`);
  ['blur', 'focus', 'pagehide', 'pageshow', 'resize', 'beforeunload', 'hashchange', 'popstate'].forEach((t) => addEventListener(t, log)); document.addEventListener('visibilitychange', log);
  console.log('[via] display-mode standalone =', matchMedia('(display-mode: standalone)').matches);
}
(async () => {
  save();
  let c; try { c = await loadContent(); } catch { show('Error', el('h1', {}, 'Could not load routes'), el('p', {}, 'Check your connection and reload the page.')); return; }
  const md = await loadMapData();
  const known = (id: string) => c.rooms.some((r) => r.id === id);
  const render = () => {
    const [, v, a, b] = location.hash.slice(1).split('/').map(decodeURIComponent);
    switch (v) {
      case 'prefs': return prefsView();
      case 'select': return select(c, a === 'to' ? 'to' : 'from');
      case 'step': return step(c, Math.max(0, parseInt(a) || 0));
      case 'map': return mapView(c, parseInt(a) || 0);
      case 'arrived': return arrived(c);
      case '3d': return mapScreen(c, md, parseInt(a) || 0);
      case 'from': if (known(a)) { sel.from = a; save(); } return go('/'); // QR code at a starting point
      case 'go': if (known(a) && known(b)) { sel.from = a; sel.to = b; save(); return go('/step/0'); } return go('/');
      default: return home(c);
    }
  };
  const safe = () => { try { render(); } catch (e) { console.error(e); show('Error', null, el('h1', {}, 'Something went wrong'), el('p', {}, 'Please go back to the start.'), el('button', { type: 'button', class: 'btn primary', onclick: () => go('/') }, 'Home')); } };
  addEventListener('hashchange', safe); safe();
  if ('serviceWorker' in navigator && import.meta.env.PROD) navigator.serviceWorker.register(import.meta.env.BASE_URL + 'sw.js').catch(() => {});
})();
