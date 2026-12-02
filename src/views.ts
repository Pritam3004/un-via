import type { Content, MapData, Room } from './data';
import { nearest, plan, where, Plan } from './engine';
import { ico, illus } from './icons';
import { prefs, sel, save } from './store';
import { S } from './strings';
import { el, go, show } from './ui';

const BASE = import.meta.env.BASE_URL;
const emblem = (small = false) => { const i = el('img', { class: 'emblem' + (small ? ' sm' : ''), src: BASE + 'brand/un-emblem.svg', alt: 'United Nations emblem' }); i.addEventListener('error', () => i.remove()); return i; };
const sp = (wide = false) => el('span', { class: 'sp' + (wide ? ' wide' : '') });
const bar = (left: Node | null, mid: Node | string, right: Node | null, wide = false) => el('header', { class: 'appbar' }, el('div', { class: 'in' }, left ?? sp(wide), el('div', { class: 'mid' }, mid), right ?? sp(wide)));
const lock = (t: string) => el('span', { class: 'lock' }, emblem(true), el('span', {}, t));
const ib = (name: Parameters<typeof ico>[0], label: string, on: () => void) => el('button', { type: 'button', class: 'ibtn', 'aria-label': label, title: label, onclick: on }, ico(name));
const abtn = (label: string, name: Parameters<typeof ico>[0], on: () => void, cls = '', after = false, extra: Record<string, any> = {}) =>
  el('button', { type: 'button', class: 'btn ' + cls, onclick: on, ...extra }, !after && ico(name), el('span', {}, label), after && ico(name));
const brand = () => bar(null, el('span', { class: 'lock big' }, emblem(), el('span', { class: 'brand' }, S.appName)), el('div', { class: 'tools' }, ib('map', S.mapShow, () => go('/3d/0')), ib('sliders', S.prefs, () => go('/prefs'))), true);
const sub = (title: string, to: string) => bar(ib('arrow-left', S.back, () => go(to)), lock(title), null);
const room = (c: Content, id: string) => c.rooms.find((r) => r.id === id);
const mins = (s: number) => Math.max(1, Math.round(s / 60));
let memo: { k: string; p: Plan | null } | undefined;
const route = (c: Content) => { const k = [sel.from, sel.to, prefs.profile, c.updated].join('|'); if (memo?.k !== k) memo = { k, p: plan(c, sel.from, sel.to, prefs.profile) }; return memo.p; };
const radios = (legend: string, name: string, opts: [string, string, Parameters<typeof ico>[0]?][], get: () => string, set: (v: string) => void, cls = 'opts') =>
  el('fieldset', { class: cls }, el('legend', {}, legend), ...opts.map(([v, l, i]) => el('label', { class: 'opt' }, el('input', { type: 'radio', name, value: v, checked: get() === v, onchange: () => { set(v); save(); } }), el('span', { class: 'tile' }, i && ico(i), l))));

export function home(c: Content) {
  const f = room(c, sel.from), t = room(c, sel.to), ready = !!(f && t);
  const slot = (icon: 'pin' | 'flag', label: string, r: Room | undefined, ph: string, kind: string) =>
    el('button', { type: 'button', class: 'slot', onclick: () => go('/select/' + kind) }, el('span', { class: 'slot-ic' }, ico(icon)),
      el('span', { class: 'slot-tx' }, el('small', {}, label), el('b', {}, r ? r.name : ph)), ico('chevron'));
  show('Home', brand(),
    el('section', { class: 'hero' }, el('h1', {}, S.hello), el('p', { class: 'mut' }, S.tagline)),
    el('section', { class: 'card plan' },
      slot('pin', S.from, f, S.pickStart, 'from'),
      el('div', { class: 'swaprow' }, el('hr'), ib('swap', S.swap, () => { [sel.from, sel.to] = [sel.to, sel.from]; save(); go('/'); render(); }), el('hr')),
      slot('flag', S.to, t, S.pickDest, 'to')),
    radios(S.routeType, 'profile', [['standard', S.standard, 'route'], ['accessible', S.accessible, 'wheelchair']], () => prefs.profile, (v) => (prefs.profile = v as any), 'seg'),
    abtn(S.start, 'arrow-right', () => go('/step/0'), 'primary big', true, { disabled: !ready, 'aria-describedby': 'hint' }),
    f && abtn(S.nearestWc, 'toilet', () => { const w = nearest(c, f.id, (r) => r.type === 'Toilet', prefs.profile); if (w) { sel.to = w.id; save(); go('/step/0'); } else { sel.to = ''; save(); noRoute(); } }),
    !ready && el('p', { id: 'hint', class: 'mut center' }, S.chooseBoth),
    el('p', { class: 'mut small center' }, `${S.updated}: ${c.updated}. ${S.offline}`));
  function render() { home(c); }
}

export function select(c: Content, kind: 'from' | 'to') {
  const other = kind === 'from' ? sel.to : sel.from, title = kind === 'from' ? S.pickStart : S.pickDest;
  const items = c.rooms.filter((r) => (kind === 'from' ? r.start : r.dest) && r.id !== other), list = el('div', { class: 'groups' });
  const fill = (q: string) => {
    const t = q.toLowerCase().trim(), hit = items.filter((r) => [r.name, r.number, r.type, ...r.aliases, where(c, r.floor)].join(' ').toLowerCase().includes(t));
    const floors = [...c.floors].sort((a, b) => c.buildings.findIndex((x) => x.id === a.building) - c.buildings.findIndex((x) => x.id === b.building) || a.level - b.level);
    const groups = floors.map((f) => ({ f, rs: hit.filter((r) => r.floor === f.id) })).filter((g) => g.rs.length);
    list.replaceChildren(...(groups.length ? groups.flatMap(({ f, rs }) => [el('h2', {}, ico('building'), where(c, f.id)),
      ...rs.map((r) => el('button', { type: 'button', class: 'room', 'aria-current': r.id === sel[kind] ? 'true' : false, onclick: () => { sel[kind] = r.id; save(); go('/'); } },
        el('span', { class: 'rt' }, el('b', {}, r.name), el('small', {}, [r.number, r.type, r.capacity ? r.capacity + ' seats' : '', r.notes].filter(Boolean).join(' · '))),
        r.accessible && el('span', { class: 'badge' }, ico('wheelchair'), el('span', { class: 'sr' }, S.stepFree)), ico('chevron')))]) : [el('p', { class: 'mut' }, S.none)]));
  };
  const q = el('input', { type: 'search', 'aria-label': S.search, placeholder: S.search, oninput: () => fill(q.value) });
  fill('');
  show(title, sub(title, '/'), el('h1', { class: 'sr' }, title), el('label', { class: 'search' }, ico('search'), q), list);
}

export function prefsView() {
  show(S.prefs, sub(S.prefs, '/'), el('h1', { class: 'sr' }, S.prefs),
    radios(S.routeType, 'profile', [['standard', S.standard, 'route'], ['accessible', S.accessible, 'wheelchair']], () => prefs.profile, (v) => (prefs.profile = v as any)),
    radios(S.layout, 'hand', [['right', S.rightHand], ['left', S.leftHand]], () => prefs.hand, (v) => (prefs.hand = v as any)),
    radios(S.textSize, 'size', [['s', S.small], ['m', S.medium], ['l', S.large]], () => prefs.size, (v) => (prefs.size = v as any)),
    abtn(S.done, 'check', () => go('/'), 'primary big'));
}

function confirmExit() {
  const d = el('dialog', { 'aria-labelledby': 'dt' }, el('h2', { id: 'dt' }, S.leave), el('div', { class: 'row' },
    abtn(S.leaveNo, 'arrow-left', () => d.close()), abtn(S.leaveYes, 'x', () => { d.close(); go('/'); }, 'primary')));
  d.addEventListener('close', () => d.remove()); document.body.append(d); d.showModal();
}

export function noRoute() {
  show(S.noRoute, sub(S.noRoute, '/'), el('h1', {}, S.noRoute), el('p', {}, prefs.profile === 'accessible' ? S.noAccessible : S.noRouteText),
    abtn(S.prefs, 'sliders', () => go('/prefs')), abtn(S.back, 'home', () => go('/'), 'primary'));
}

export function step(c: Content, i: number) {
  if (!sel.from || !sel.to) return go('/');
  const p = route(c); if (!p || !p.steps.length) return noRoute();
  const n = p.steps.length; if (i >= n) return go('/arrived');
  const s = p.steps[i], fill = el('span', { class: 'fill' }); fill.style.width = ((i + 1) / n) * 100 + '%';
  const fig = s.image ? el('img', { class: 'photo', src: BASE + s.image, alt: s.alt ?? '' }) : s.icon ? el('div', { class: 'hero-ic', 'aria-hidden': 'true' }, illus(s.icon)) : null;
  show(`${i + 1}/${n}: ${s.title}`,
    bar(ib('x', S.exit, confirmExit), el('span', { class: 'count', 'aria-label': `Step ${i + 1} of ${n}` }, `${i + 1} / ${n}`), el('div', { class: 'tools' }, ib('list', S.steps, () => go('/map/' + i)), ib('map', S.mapShow, () => go('/3d/' + i)))),
    el('div', { class: 'prog', role: 'progressbar', 'aria-label': 'Route progress', 'aria-valuemin': 1, 'aria-valuemax': n, 'aria-valuenow': i + 1 }, fill),
    el('p', { class: 'chip' }, ico('building'), s.where),
    !s.verified && el('p', { class: 'warn', role: 'note' }, ico('warn'), el('span', {}, el('b', {}, S.unverified + '. '), S.unverifiedText)),
    el('div', { class: 'stepbody' }, fig, el('div', { class: 'tx' }, el('h1', {}, s.title), ...s.text.map((t) => el('p', {}, t)),
      el('p', { class: 'mut small meta' }, ico('clock'), `≈ ${s.meters} m`))),
    el('nav', { class: 'bottom', 'aria-label': 'Step navigation' },
      abtn(S.back, 'arrow-left', () => go(i === 0 ? '/' : '/step/' + (i - 1))),
      abtn(S.next, 'arrow-right', () => go(i === n - 1 ? '/arrived' : '/step/' + (i + 1)), 'primary', true)));
}

export function mapView(c: Content, i: number) {
  const p = route(c); if (!p) return go('/');
  show(S.overview, bar(ib('arrow-left', S.back, () => go('/step/' + i)), lock(S.overview), ib('map', S.mapShow, () => go('/3d/' + i))), el('h1', {}, S.overview),
    !p.verified && el('p', { class: 'warn', role: 'note' }, ico('warn'), el('span', {}, el('b', {}, S.unverified + '. '), S.unverifiedText)),
    el('p', { class: 'mut' }, `${p.meters} m · ≈ ${mins(p.seconds)} min · ${prefs.profile === 'accessible' ? S.accessible : S.standard}`),
    el('ol', { class: 'timeline' }, ...p.steps.map((s, k) => el('li', {}, el('button', { type: 'button', class: 'tl' + (k === i ? ' now' : ''), 'aria-current': k === i ? 'step' : false, onclick: () => go('/step/' + k) },
      el('span', { class: 'dot' }, String(k + 1)), el('span', { class: 'rt' }, el('b', {}, s.title), el('small', {}, s.where)))))));
}

export function arrived(c: Content) {
  const p = route(c); if (!p) return go('/');
  show(S.arrived, bar(null, S.appName, null), el('div', { class: 'hero-ic ok', 'aria-hidden': 'true' }, illus('arrive')), el('h1', {}, S.arrived),
    el('p', { class: 'center' }, `${S.arrivedText} ${room(c, sel.to)?.name ?? ''}`.trim()),
    abtn(S.confirm, 'check', () => { sel.from = sel.to; sel.to = ''; save(); go('/'); }, 'primary big'),
    abtn(S.startNew, 'home', () => { sel.from = ''; sel.to = ''; save(); go('/'); }),
    abtn(S.back, 'arrow-left', () => go('/step/' + (p.steps.length - 1))));
}

export async function mapScreen(c: Content, md: MapData | null, i: number) {
  const p = sel.from && sel.to ? route(c) : null, back = p ? '/step/' + i : '/';
  const holder = el('div', { class: 'map3d', role: 'application', 'aria-label': S.mapAria }), chips = el('div', { class: 'chips', role: 'group', 'aria-label': S.layers });
  show(S.mapTitle, bar(ib('arrow-left', S.back, () => go(back)), lock(S.mapTitle), p ? ib('list', S.steps, () => go('/map/' + i)) : null), el('h1', { class: 'sr' }, S.mapTitle), chips, holder, el('p', { class: 'mut small' }, S.mapNote));
  if (!md) { holder.textContent = S.mapMissing; return; }
  try {
    const { mount, GROUPS } = await import('./map3d');
    const ns = new Map(c.nodes.map((n) => [n.id, n])), route3 = p ? p.nodes.map((id) => ns.get(id)).filter((n) => n && n.lng != null).map((n) => [n!.lng!, n!.lat!] as [number, number]) : [];
    const api = await mount(holder, md, { route: route3, focus: p?.steps[i]?.at });
    for (const [g, label, icon, on] of GROUPS) chips.append(el('button', { type: 'button', class: 'chipbtn', 'aria-pressed': String(on), onclick: (e: Event) => { const b = e.currentTarget as HTMLElement, on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(on)); api.toggle(g, on); } }, ico(icon as any), label));
  } catch { holder.textContent = S.mapFail; }
}
