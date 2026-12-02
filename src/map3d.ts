import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import type { MapData } from './data';
import { ico } from './icons';
import { S } from './strings';
import { el } from './ui';

/** [id, label, icon, shown by default]. Everything else starts hidden so the map stays calm. */
export const GROUPS = [['services', S.gServices, 'info', true], ['rooms', S.gRooms, 'building', true], ['toilets', S.gToilets, 'wheelchair', false],
  ['doors', S.gDoors, 'door', false], ['transport', S.gTransport, 'bus', false], ['smoking', S.gSmoking, 'smoke', false]] as const;
const groupOf = (p: any): string | null => p.kind === 'door' || p.kind === 'gate' ? 'doors' : p.poi === 'toilet-accessible' ? 'toilets' : p.poi === 'service' ? 'services' : p.poi === 'room' ? 'rooms'
  : p.poi === 'transport' || p.poi === 'taxi' ? 'transport' : p.poi === 'smoking' ? 'smoking' : null;
let active: { remove(): void } | undefined;

/** Draws the 3D campus: ground (park, water, paths), extruded buildings, pins and the route. Only one map exists at a time. */
export async function mount(host: HTMLElement, md: MapData, o: { route: [number, number][]; focus?: [number, number] }) {
  active?.remove();
  const kind = (k: string) => md.features.filter((f) => f.properties.kind === k), bld = kind('building'), land = kind('land');
  const b = new maplibregl.LngLatBounds(); bld.forEach((f) => (f.geometry.coordinates[0] as [number, number][]).forEach((c) => b.extend(c)));
  const map = (active = new maplibregl.Map({ container: host, bounds: b, fitBoundsOptions: { padding: 40 }, pitch: 55, bearing: -40, maxPitch: 75, attributionControl: false,
    style: { version: 8, sources: {}, light: { anchor: 'viewport', color: '#ffffff', intensity: 0.32, position: [1.3, 215, 45] }, layers: [{ id: 'bg', type: 'background', paint: { 'background-color': '#f4f4ee' } }] } as any }));
  map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right');
  await new Promise<void>((r) => map.on('load', () => r()));
  const src = (id: string, features: any[]) => map.addSource(id, { type: 'geojson', data: { type: 'FeatureCollection', features } as any });
  src('land', land); src('paths', kind('path')); src('bld', bld);
  for (const [cls, color] of [['urban', '#e4e4dc'], ['park', '#cfe3bd'], ['water', '#b6d6ec']]) map.addLayer({ id: 'land-' + cls, type: 'fill', source: 'land', filter: ['==', ['get', 'class'], cls], paint: { 'fill-color': color } });
  map.addLayer({ id: 'paths-edge', type: 'line', source: 'paths', paint: { 'line-color': '#c9bd9c', 'line-width': 3.2 }, layout: { 'line-cap': 'round' } });
  map.addLayer({ id: 'paths', type: 'line', source: 'paths', paint: { 'line-color': '#f6efdc', 'line-width': 1.8 }, layout: { 'line-cap': 'round' } });
  map.addLayer({ id: 'bld-foot', type: 'line', source: 'bld', paint: { 'line-color': '#5b6b7b', 'line-width': 1 } });
  map.addLayer({ id: 'bld3d', type: 'fill-extrusion', source: 'bld', paint: { 'fill-extrusion-color': ['get', 'color'], 'fill-extrusion-height': ['get', 'height'], 'fill-extrusion-opacity': 0.96, 'fill-extrusion-vertical-gradient': true } });
  if (o.route.length > 1) {
    map.addSource('route', { type: 'geojson', data: { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: o.route } } as any });
    map.addLayer({ id: 'route-casing', type: 'line', source: 'route', paint: { 'line-color': '#ffffff', 'line-width': 9 }, layout: { 'line-cap': 'round', 'line-join': 'round' } });
    map.addLayer({ id: 'route-line', type: 'line', source: 'route', paint: { 'line-color': '#d9480f', 'line-width': 5 }, layout: { 'line-cap': 'round', 'line-join': 'round' } });
    const end = (cls: string, name: 'pin' | 'flag', c: [number, number]) => new maplibregl.Marker({ element: el('div', { class: 'pin end ' + cls }, ico(name)) }).setLngLat(c).addTo(map);
    end('from', 'pin', o.route[0]); end('to', 'flag', o.route[o.route.length - 1]);
  }
  for (const f of bld) if (f.properties.part === 0) {
    const r: number[][] = f.geometry.coordinates[0], n = r.length - 1;
    new maplibregl.Marker({ element: el('div', { class: 'label' }, f.properties.id.length <= 6 ? f.properties.name.replace('Building ', '') : f.properties.name) }).setLngLat([r.slice(0, n).reduce((s, p) => s + p[0], 0) / n, r.slice(0, n).reduce((s, p) => s + p[1], 0) / n]).addTo(map);
  }
  const pins = new Map<string, HTMLElement[]>();
  for (const f of md.features) {
    const p = f.properties, g = groupOf(p); if (!g || f.geometry.type !== 'Point') continue;
    const lines = [p.name, [p.floor, p.building && (p.building.length < 3 ? 'Building ' + p.building : p.building), p.door && 'nearest door ' + p.door].filter(Boolean).join(', '), p.detail,
      p.kind === 'door' && p.accessible ? 'Step-free door (check on site)' : '', p.near_door && p.poi === 'toilet-accessible' ? 'Near door ' + p.near_door : '', p.approx ? 'Approximate position' : ''].filter(Boolean);
    const pop = new maplibregl.Popup({ offset: 16 }).setDOMContent(el('div', { class: 'pop' }, ...lines.map((t, i) => el(i ? 'p' : 'b', {}, t))));
    const isRoom = g === 'rooms', icon = g === 'services' && p.category === 'Food & drink' ? 'cup' : (GROUPS.find((x) => x[0] === g)![2] as any);
    const pin = el('button', { type: 'button', class: 'pin ' + g, 'aria-label': lines[0] + (p.floor ? ', ' + p.floor : '') }, isRoom ? p.label : ico(icon));
    new maplibregl.Marker({ element: pin }).setLngLat(f.geometry.coordinates).setPopup(pop).addTo(map);
    pins.set(g, [...(pins.get(g) ?? []), pin]);
  }
  const toggle = (g: string, on: boolean) => (pins.get(g) ?? []).forEach((e) => { e.style.display = on ? '' : 'none'; });
  GROUPS.forEach(([g, , , on]) => toggle(g, on));
  if (o.focus) map.easeTo({ center: o.focus, zoom: 17.8, duration: 700 });
  return { toggle };
}
