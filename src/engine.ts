import type { Content, Edge, Icon, Profile, Room } from './data';

/** Routing rules. Cost is estimated walking time in seconds. Change numbers or add a profile here. */
export const ROUTING = {
  walkSpeed: 1.2,       // metres per second
  stairsFactor: 2,      // stairs take twice as long per metre
  liftWait: 40,         // seconds waiting for and riding a lift
  accessibleRequiresVerified: false, // set true once your data is checked: accessible routes then only use edges with verified=yes
};
const allow: Record<Profile, (e: Edge) => boolean> = {
  standard: () => true,
  accessible: (e) => e.accessible && e.kind !== 'stairs' && (!ROUTING.accessibleRequiresVerified || e.verified), // never stairs, never an edge not marked step-free
};
export const seconds = (e: Edge) => (e.distance / ROUTING.walkSpeed) * (e.kind === 'stairs' ? ROUTING.stairsFactor : 1) + (e.kind === 'lift' ? ROUTING.liftWait : 0);
export const where = (c: Content, floorId: string) => {
  const f = c.floors.find((x) => x.id === floorId), b = c.buildings.find((x) => x.id === f?.building);
  return [b?.name, f?.label].filter(Boolean).join(' - ');
};
export interface PStep { title: string; text: string[]; icon?: Icon; image?: string; alt?: string; where: string; meters: number; verified: boolean; at?: [number, number] }
export interface Plan { steps: PStep[]; nodes: string[]; meters: number; seconds: number; verified: boolean }

class Heap {
  a: [number, string][] = [];
  get size() { return this.a.length; }
  push(p: number, v: string) { const a = this.a; a.push([p, v]); let i = a.length - 1; while (i > 0) { const j = (i - 1) >> 1; if (a[j][0] <= a[i][0]) break; [a[i], a[j]] = [a[j], a[i]]; i = j; } }
  pop() { const a = this.a, top = a[0], last = a.pop()!; if (a.length) { a[0] = last; let i = 0; for (;;) { let m = i; const x = 2 * i + 1, y = x + 1; if (x < a.length && a[x][0] < a[m][0]) m = x; if (y < a.length && a[y][0] < a[m][0]) m = y; if (m === i) break; [a[i], a[m]] = [a[m], a[i]]; i = m; } } return top; }
}
const cache = new WeakMap<Content, Map<string, Edge[]>>();
const adjacency = (c: Content) => {
  let m = cache.get(c); if (m) return m; m = new Map();
  for (const e of c.edges) { if (!m.has(e.from)) m.set(e.from, []); m.get(e.from)!.push(e); }
  cache.set(c, m); return m;
};
/** Dijkstra from one node. Stops early when `target` is reached. */
function search(c: Content, a: string, profile: Profile, target?: string) {
  const adj = adjacency(c), ok = allow[profile], best = new Map<string, number>([[a, 0]]), via = new Map<string, Edge>(), h = new Heap();
  h.push(0, a);
  while (h.size) {
    const [d, u] = h.pop()!;
    if (d > (best.get(u) ?? Infinity)) continue;
    if (u === target) break;
    for (const e of adj.get(u) ?? []) {
      if (!ok(e)) continue;
      const nd = d + seconds(e);
      if (nd < (best.get(e.to) ?? Infinity)) { best.set(e.to, nd); via.set(e.to, e); h.push(nd, e.to); }
    }
  }
  return { best, via };
}
const nodeOf = (c: Content, roomId: string) => c.rooms.find((r) => r.id === roomId)?.node;

/** Fastest route between two rooms for the chosen profile. Returns null when no route exists. */
export function plan(c: Content, fromRoom: string, toRoom: string, profile: Profile): Plan | null {
  const a = nodeOf(c, fromRoom), b = nodeOf(c, toRoom);
  if (!a || !b || a === b) return null;
  const { best, via } = search(c, a, profile, b);
  if (!best.has(b)) return null;
  const path: Edge[] = [], ids = [b]; for (let v = b; v !== a;) { const e = via.get(v)!; path.unshift(e); ids.unshift(e.from); v = e.from; }
  const steps: PStep[] = []; let carry = 0;
  for (const e of path) {
    carry += e.distance;
    if (!e.title) continue; // silent connector: its distance is added to the next step
    const node = c.nodes.find((n) => n.id === e.to)!;
    steps.push({ title: e.title, text: e.text, icon: e.icon, image: e.image, alt: e.alt, where: where(c, node.floor), meters: Math.round(carry), verified: e.verified, at: node.lng != null ? [node.lng, node.lat!] : undefined }); carry = 0;
  }
  if (carry && steps.length) steps[steps.length - 1].meters += Math.round(carry); // trailing silent connectors: no distance is lost
  return { steps, nodes: ids, meters: Math.round(path.reduce((s, e) => s + e.distance, 0)), seconds: Math.round(best.get(b)!), verified: steps.every((x) => x.verified) };
}

/** Closest room (by travel time for this profile) that matches `want`, e.g. the nearest accessible toilet. */
export function nearest(c: Content, fromRoom: string, want: (r: Room) => boolean, profile: Profile): Room | null {
  const a = nodeOf(c, fromRoom); if (!a) return null;
  const { best } = search(c, a, profile);
  let out: Room | null = null, t = Infinity;
  for (const r of c.rooms) { const d = best.get(r.node); if (d !== undefined && d < t && r.id !== fromRoom && want(r)) { t = d; out = r; } }
  return out;
}
