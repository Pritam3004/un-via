// content/*.csv  ->  public/data/via.json   (run automatically by npm run dev / build)
import { readFileSync, existsSync, writeFileSync } from 'node:fs';
const dir = new URL('../content/', import.meta.url);
function csv(name) {
  if (!existsSync(new URL(name, dir))) return [];
  const t = readFileSync(new URL(name, dir), 'utf8').replace(/^\uFEFF/, ''), rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (q) { if (ch === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += ch; }
    else if (ch === '"') q = true; else if (ch === ',') { row.push(f); f = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && t[i + 1] === '\n') i++; row.push(f); f = ''; rows.push(row); row = []; } else f += ch;
  }
  if (f !== '' || row.length) { row.push(f); rows.push(row); }
  const [h, ...r] = rows.filter((x) => x.some((c) => c.trim() !== '') && !x[0].trim().startsWith('#'));
  return r.map((a) => Object.fromEntries(h.map((k, i) => [k.trim(), (a[i] ?? '').trim()])));
}
const yes = (v) => /^(yes|true|1|y)$/i.test(v), list = (v, s = '|') => (v ? v.split(s).map((x) => x.trim()).filter(Boolean) : []), opt = (v) => (v === '' ? undefined : v);
const buildings = csv('buildings.csv').map((r) => ({ id: r.id, name: r.name, short_name: opt(r.short_name), address: opt(r.address), opening_hours: opt(r.opening_hours), notes: opt(r.notes) }));
const floors = csv('floors.csv').map((r) => ({ id: r.id, building: r.building, level: Number(r.level), label: r.label, plan_image: opt(r.plan_image) }));
const nodes = csv('nodes.csv').map((r) => ({ id: r.id, building: r.building, floor: r.floor, type: r.type, name: opt(r.name), lng: r.lng === '' || r.lng === undefined ? undefined : Number(r.lng), lat: r.lat === '' || r.lat === undefined ? undefined : Number(r.lat) }));
const N = new Map(nodes.map((n) => [n.id, n]));
const DETOUR = 1.3; // straight line x 1.3 when distance_m is left blank
const metres = (a, b) => Math.hypot((b.lng - a.lng) * 111320 * Math.cos((a.lat * Math.PI) / 180), (b.lat - a.lat) * 110540);
const rooms = csv('rooms.csv').map((r) => ({ id: r.id, building: r.building, floor: r.floor, number: opt(r.number), name: r.name, type: opt(r.type), capacity: r.capacity === '' ? undefined : Number(r.capacity), accessible: yes(r.accessible), aliases: list(r.aliases), node: r.node, start: yes(r.start), dest: yes(r.dest), notes: opt(r.notes) }));
const edges = [];
for (const r of csv('edges.csv')) {
  const e = { from: r.from, to: r.to, distance: r.distance_m === '' ? (N.get(r.from)?.lng != null && N.get(r.to)?.lng != null ? Math.max(1, Math.round(metres(N.get(r.from), N.get(r.to)) * DETOUR)) : NaN) : Number(r.distance_m), kind: r.kind || 'walk', accessible: yes(r.accessible), verified: yes(r.verified), title: opt(r.title), text: list(r.text), icon: opt(r.icon), image: opt(r.image), alt: opt(r.alt), source: opt(r.source) };
  edges.push(e); if (yes(r.both)) edges.push({ ...e, from: r.to, to: r.from });
}
// Real outdoor footpaths (content/map/outdoor-network.json, made by scripts/refine-to-osm.py from OpenStreetMap) link every gate and door.
// Path pieces are silent edges, so a walk across the grounds becomes ONE step ("Walk to Door A15, 240 m") with the true distance.
if (existsSync(new URL('map/outdoor-network.json', dir))) {
  const net = JSON.parse(readFileSync(new URL('map/outdoor-network.json', dir), 'utf8'));
  const piece = [];
  for (const [k, [lng, lat]] of Object.entries(net.nodes)) { const n = { id: 'p:' + k, building: 'grounds', floor: 'grounds-L0', type: 'outdoor', lng, lat }; nodes.push(n); piece.push(n); }
  const silent = (from, to, distance, kind, accessible) => edges.push({ from, to, distance, kind, accessible, verified: false, text: [] }); // no source field: keeps via.json small
  for (const [a, b, d, steps, acc] of net.edges) for (const [from, to] of [['p:' + a, 'p:' + b], ['p:' + b, 'p:' + a]]) silent(from, to, d, steps ? 'stairs' : 'walk', !!acc && !steps);
  for (const n of [...nodes]) {
    if (n.floor !== 'grounds-L0' || !/^(g|d)-/.test(n.id) || n.lng == null) continue;
    let best = null; for (const p of piece) { const d = metres(n, p); if (!best || d < best.d) best = { d, p }; }
    if (!best || best.d > 80) { console.warn(`WARN  ${n.id} is ${best ? Math.round(best.d) : '?'} m from the nearest footpath: not connected`); continue; }
    const d = Math.max(1, Math.round(best.d));
    edges.push({ from: best.p.id, to: n.id, distance: d, kind: 'walk', accessible: true, verified: false, title: 'Walk to ' + n.name, text: ['Follow the paths on the grounds.', 'Route taken from OpenStreetMap footpaths: check on site.'], icon: 'straight', source: 'OpenStreetMap footpath' });
    silent(n.id, best.p.id, d, 'walk', true);
  }
}
writeFileSync(new URL('../public/data/via.json', import.meta.url), JSON.stringify({ updated: new Date().toISOString().slice(0, 10), buildings, floors, nodes, rooms, edges }));
console.log(`content: ${buildings.length} buildings, ${floors.length} floors, ${rooms.length} rooms, ${nodes.length} nodes, ${edges.length} edges`);
