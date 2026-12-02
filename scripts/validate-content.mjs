// Checks public/data/via.json. Errors fail the build; warnings show gaps (e.g. rooms with no accessible route).
import { readFileSync, existsSync } from 'node:fs';
const c = JSON.parse(readFileSync(process.argv[2] ?? new URL('../public/data/via.json', import.meta.url), 'utf8')), err = [], warn = [];
const ICONS = new Set(['turnstile','straight','left','right','turn-left','turn-right','cross','door','stairs-up','stairs-down','lift','arrive']);
const KINDS = new Set(['walk', 'stairs', 'lift', 'ramp', 'door', 'cross']);
const map = (a, what) => { const m = new Map(); for (const x of a) { if (!x.id) err.push(what + ' without id'); else if (m.has(x.id)) err.push(`duplicate ${what} ${x.id}`); m.set(x.id, x); } return m; };
const B = map(c.buildings, 'building'), F = map(c.floors, 'floor'), N = map(c.nodes, 'node'), R = map(c.rooms, 'room');
for (const f of c.floors) { if (!B.has(f.building)) err.push(`floor ${f.id}: unknown building`); if (!Number.isFinite(f.level)) err.push(`floor ${f.id}: level must be a number`); if (f.plan_image && !existsSync(new URL('../public/' + f.plan_image, import.meta.url))) err.push(`floor ${f.id}: plan image missing`); }
for (const n of c.nodes) if (!F.has(n.floor) || !B.has(n.building)) err.push(`node ${n.id}: unknown building or floor`); else if (F.get(n.floor).building !== n.building) err.push(`node ${n.id}: floor belongs to another building`);
for (const r of c.rooms) { if (!r.name) err.push(`room ${r.id}: name`); if (!N.has(r.node)) err.push(`room ${r.id}: unknown node ${r.node}`); if (!F.has(r.floor) || F.get(r.floor)?.building !== r.building) err.push(`room ${r.id}: floor/building mismatch`); if (!r.start && !r.dest) warn.push(`room ${r.id} is neither start nor dest, so it never appears in the app`); }
const adj = { standard: new Map(), accessible: new Map() };
c.edges.forEach((e, i) => {
  const w = `edge ${e.from}>${e.to}`;
  if (!N.has(e.from) || !N.has(e.to)) return err.push(w + ': unknown node');
  if (!(e.distance > 0)) err.push(w + ': distance_m must be > 0');
  if (!KINDS.has(e.kind)) err.push(`${w}: kind must be ${[...KINDS].join('/')}`);
  if (e.kind === 'stairs' && e.accessible) err.push(w + ': stairs cannot be accessible');
  if (e.title && !e.text.length) err.push(w + ': has a title but no text');
  if (e.icon && !ICONS.has(e.icon)) err.push(`${w}: unknown icon "${e.icon}"`);
  if (e.image && !existsSync(new URL('../public/' + e.image, import.meta.url))) err.push(`${w}: image file missing`);
  if (e.image && !e.alt) err.push(w + ': image needs alt text');
  if (e.accessible && /\bstairs?\b|\bsteps?\b/i.test((e.title ?? '') + ' ' + e.text.join(' ').replace(/no (stairs|steps)|step-free|without (stairs|steps)/gi, ''))) warn.push(w + ': accessible edge mentions stairs/steps');
  for (const p of ['standard', 'accessible']) if (p === 'standard' || e.accessible) { if (!adj[p].has(e.from)) adj[p].set(e.from, []); adj[p].get(e.from).push(e.to); }
});
const reach = (p, s) => { const seen = new Set([s]), q = [s]; while (q.length) for (const v of adj[p].get(q.shift()) ?? []) if (!seen.has(v)) { seen.add(v); q.push(v); } return seen; };
const gaps = { standard: [], accessible: [] };
for (const a of c.rooms.filter((r) => r.start)) for (const p of ['standard', 'accessible']) {
  const s = reach(p, a.node);
  for (const b of c.rooms.filter((r) => r.dest && r.id !== a.id)) if (!s.has(b.node)) gaps[p].push(`${a.id} > ${b.id}`);
}
for (const p of ['standard', 'accessible']) if (gaps[p].length) warn.push(`${gaps[p].length} start/destination pairs have no ${p} route, e.g. ${gaps[p].slice(0, 3).join(', ')}`);
const unv = c.edges.filter((e) => !e.verified).length; if (unv) warn.push(`${unv} of ${c.edges.length} edges are not verified on site (verified=no): users will see an unverified-directions notice`);
warn.forEach((w) => console.warn('WARN ', w)); err.forEach((e) => console.error('ERROR', e));
console.log(`${c.buildings.length} buildings, ${c.floors.length} floors, ${c.rooms.length} rooms, ${c.nodes.length} nodes, ${c.edges.length} edges: ${err.length} errors, ${warn.length} warnings`);
process.exit(err.length ? 1 : 0);
