import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { MapData } from './data';
import { Ico, type IconName } from './icons';
import { S } from './strings';

type LngLat = [number, number];
/** [id, label, icon, shown by default]. Everything else starts hidden so the map stays calm. */
const GROUPS = [['services', S.gServices, 'info', true], ['rooms', S.gRooms, 'building', true], ['toilets', S.gToilets, 'wheelchair', false],
  ['doors', S.gDoors, 'door', false], ['transport', S.gTransport, 'bus', false], ['smoking', S.gSmoking, 'smoke', false]] as const;
const groupOf = (p: any): string | null => p.kind === 'door' || p.kind === 'gate' ? 'doors' : p.poi === 'toilet-accessible' ? 'toilets' : p.poi === 'service' ? 'services' : p.poi === 'room' ? 'rooms'
  : p.poi === 'transport' || p.poi === 'taxi' ? 'transport' : p.poi === 'smoking' ? 'smoking' : null;

const FH = 3.2, GAP = 0.18;   // metres per floor, and a thin gap so the floors read as separate slabs
const shade = (hex: string, f: number) => '#' + [1, 3, 5].map((i) => Math.round(Math.min(255, parseInt(hex.slice(i, i + 2), 16) * f)).toString(16).padStart(2, '0')).join('');
/** One extruded slab per floor for buildings that have floor data; other buildings stay a single block. */
const slabs = (bld: any[]) => bld.flatMap((f) => {
  const p = f.properties; if (p.min_level == null) return [{ ...f, properties: { ...p, base: 0, top: p.height, level: 0, shell: true } }];
  return Array.from({ length: p.max_level - p.min_level + 1 }, (_, i) => ({ type: 'Feature', geometry: f.geometry,
    properties: { ...p, level: p.min_level + i, base: i * FH, top: (i + 1) * FH - (i === p.max_level - p.min_level ? 0 : GAP), shell: false, color: shade(p.color, i % 2 ? 0.9 : 1.05) } }));
});
const centroid = (ring: number[][]): LngLat => { const r = ring.slice(0, -1); return [r.reduce((s, p) => s + p[0], 0) / r.length, r.reduce((s, p) => s + p[1], 0) / r.length]; };

/* ---------- a MapLibre marker whose content is React ---------- */

interface MarkerProps {
  map: maplibregl.Map; lngLat: LngLat; tag?: 'div' | 'button'; className: string; label?: string; hidden?: boolean;
  popup?: ReactNode; lift?: { heightM: number; lat: number }; children: ReactNode;
}
/** Puts React children on the map at a position. Optional popup, and optional lift so a pin sits at its floor's height. */
function Marker({ map, lngLat, tag = 'div', className, label, hidden, popup, lift, children }: MarkerProps) {
  const [node] = useState(() => { const n = document.createElement(tag); n.className = className; if (tag === 'button') n.setAttribute('type', 'button'); if (label) n.setAttribute('aria-label', label); return n; });
  const [popupNode] = useState(() => document.createElement('div'));
  const marker = useRef<maplibregl.Marker>();
  useEffect(() => { node.style.display = hidden ? 'none' : ''; }, [node, hidden]);
  useEffect(() => {
    const m = new maplibregl.Marker({ element: node }).setLngLat(lngLat);
    if (popup) m.setPopup(new maplibregl.Popup({ offset: 16 }).setDOMContent(popupNode));
    m.addTo(map); marker.current = m;
    return () => { m.remove(); };
  }, [map, node, popupNode, lngLat, !!popup]);
  useEffect(() => {
    if (!lift) return;
    const place = () => {
      const metresPerPx = (40075016.686 * Math.cos((lift.lat * Math.PI) / 180)) / (512 * 2 ** map.getZoom());
      marker.current?.setOffset([0, -(lift.heightM / metresPerPx) * Math.cos((map.getPitch() * Math.PI) / 180)]);
    };
    map.on('zoom', place); map.on('pitch', place); place();
    return () => { map.off('zoom', place); map.off('pitch', place); };
  }, [map, lift?.heightM, lift?.lat]);
  return <>{createPortal(children, node)}{popup && createPortal(popup, popupNode)}</>;
}

/* ---------- the map ---------- */

interface Props { md: MapData; route: LngLat[]; focus?: LngLat }

/** The 3D campus: ground (park, water, paths), extruded floors, pins and the route, with layer and floor pickers above it. */
export default function CampusMap({ md, route, focus }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<maplibregl.Map | null>(null), [failed, setFailed] = useState(false);
  const [shown, setShown] = useState<Record<string, boolean>>(() => Object.fromEntries(GROUPS.map(([g, , , on]) => [g, on])));
  const [level, setLevel] = useState<number | null>(null);

  const data = useMemo(() => {
    const kind = (k: string) => md.features.filter((f) => f.properties.kind === k);
    const bld = kind('building'), context = kind('context'), minLevel = new Map<string, number>(bld.filter((f) => f.properties.min_level != null).map((f) => [f.properties.id, f.properties.min_level]));
    const levels = [...new Set(bld.flatMap((f) => (f.properties.min_level == null ? [] : Array.from({ length: f.properties.max_level - f.properties.min_level + 1 }, (_, i) => f.properties.min_level + i))))].sort((a, b) => a - b);
    const labels = bld.filter((f) => f.properties.part === 0).map((f) => ({ id: f.properties.id as string, at: centroid(f.geometry.coordinates[0]), text: (f.properties.id.length <= 6 ? f.properties.name.replace('Building ', '') : f.properties.name) as string }));
    const pins = md.features.flatMap((f) => (f.geometry.type === 'Point' && groupOf(f.properties) ? [{ f, group: groupOf(f.properties)! }] : []));
    return { kind, bld, context, minLevel, levels, labels, pins };
  }, [md]);

  // Create the map once per data set and add every layer when its style has loaded.
  useEffect(() => {
    let dead = false, m: maplibregl.Map | undefined;
    try {
      const b = new maplibregl.LngLatBounds(); // open on the Palais itself (buildings with floor data), not on the outlying villas
      data.bld.filter((f) => f.properties.min_level != null).forEach((f) => (f.geometry.coordinates[0] as LngLat[]).forEach((c) => b.extend(c)));
      m = new maplibregl.Map({ container: host.current!, bounds: b, fitBoundsOptions: { padding: 40 }, pitch: 55, bearing: -40, maxPitch: 75, attributionControl: false,
        style: { version: 8, sources: {}, light: { anchor: 'viewport', color: '#ffffff', intensity: 0.32, position: [1.3, 215, 45] }, layers: [{ id: 'bg', type: 'background', paint: { 'background-color': '#f4f4ee' } }] } as any });
    } catch { setFailed(true); return; }
    const map = m;
    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right');
    map.on('load', () => {
      if (dead) return;
      const src = (id: string, features: any[]) => map.addSource(id, { type: 'geojson', data: { type: 'FeatureCollection', features } as any });
      src('land', data.kind('land')); src('paths', data.kind('path')); src('bld', data.bld); src('floors', [...slabs(data.bld), ...data.context.map((f) => ({ ...f, properties: { ...f.properties, base: 0, top: f.properties.height, level: 0, shell: true } }))]);
      for (const [cls, color] of [['urban', '#e4e4dc'], ['park', '#cfe3bd'], ['water', '#b6d6ec']]) map.addLayer({ id: 'land-' + cls, type: 'fill', source: 'land', filter: ['==', ['get', 'class'], cls], paint: { 'fill-color': color } });
      map.addLayer({ id: 'paths-edge', type: 'line', source: 'paths', paint: { 'line-color': '#c9bd9c', 'line-width': 3.2 }, layout: { 'line-cap': 'round' } });
      map.addLayer({ id: 'paths', type: 'line', source: 'paths', paint: { 'line-color': '#f6efdc', 'line-width': 1.8 }, layout: { 'line-cap': 'round' } });
      map.addLayer({ id: 'bld-foot', type: 'line', source: 'bld', paint: { 'line-color': '#5b6b7b', 'line-width': 1 } });
      map.addLayer({ id: 'floors3d', type: 'fill-extrusion', source: 'floors', paint: { 'fill-extrusion-color': ['get', 'color'], 'fill-extrusion-base': ['get', 'base'], 'fill-extrusion-height': ['get', 'top'], 'fill-extrusion-opacity': 0.97, 'fill-extrusion-vertical-gradient': true } });
      if (route.length > 1) {
        map.addSource('route', { type: 'geojson', data: { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: route } } as any });
        map.addLayer({ id: 'route-casing', type: 'line', source: 'route', paint: { 'line-color': '#ffffff', 'line-width': 9 }, layout: { 'line-cap': 'round', 'line-join': 'round' } });
        map.addLayer({ id: 'route-line', type: 'line', source: 'route', paint: { 'line-color': '#d9480f', 'line-width': 5 }, layout: { 'line-cap': 'round', 'line-join': 'round' } });
      }
      if (focus) map.easeTo({ center: focus, zoom: 17.8, duration: 700 });
      setMap(map);
    });
    return () => { dead = true; setMap(null); map.remove(); };
  }, [data, route, focus]);

  // Floor picker: show floors up to the chosen one (cut-away) and highlight it.
  useEffect(() => {
    if (!map) return;
    map.setFilter('floors3d', level === null ? null : ['any', ['==', ['get', 'shell'], true], ['<=', ['get', 'level'], level]]);
    map.setPaintProperty('floors3d', 'fill-extrusion-color', level === null ? ['get', 'color'] : ['case', ['==', ['get', 'level'], level], '#2fb0e8', ['get', 'color']]);
  }, [map, level]);

  const toggle = (g: string) => setShown((s) => ({ ...s, [g]: !s[g] }));
  const endPoints = route.length > 1 ? { from: route[0], to: route[route.length - 1] } : null;
  return (
    <>
      <div className="chips" role="group" aria-label={S.layers}>
        {GROUPS.map(([g, label, icon]) => (
          <button type="button" key={g} className="chipbtn" aria-pressed={shown[g]} onClick={() => toggle(g)}><Ico name={icon} />{label}</button>
        ))}
      </div>
      <div className="chips floors" role="group" aria-label={S.floors}>
        {[null, ...data.levels].map((l) => (
          <button type="button" key={String(l)} className="chipbtn fl" aria-pressed={l === level} onClick={() => setLevel(l)}
            aria-label={l === null ? S.allFloors : l === 0 ? 'Ground floor' : 'Floor ' + l}>{l === null ? S.allFloors : String(l)}</button>
        ))}
      </div>
      <div className="map3d" role="application" aria-label={S.mapAria} ref={host}>{failed && S.mapFail}</div>
      {map && (
        <>
          {endPoints && <Marker map={map} lngLat={endPoints.from} className="pin end from"><Ico name="pin" /></Marker>}
          {endPoints && <Marker map={map} lngLat={endPoints.to} className="pin end to"><Ico name="flag" /></Marker>}
          {data.labels.map((l) => <Marker key={l.id} map={map} lngLat={l.at} className="label">{l.text}</Marker>)}
          {data.pins.map(({ f, group }, i) => <Pin key={f.properties.id ?? i} map={map} feature={f} group={group} hidden={!shown[group] || !visibleOnLevel(data.minLevel, f.properties, level)} minLevel={data.minLevel} />)}
        </>
      )}
    </>
  );
}

const levelOf = (minLevel: Map<string, number>, p: any) => (typeof p.level === 'number' && minLevel.has(p.building) ? (p.level as number) : undefined);
const visibleOnLevel = (minLevel: Map<string, number>, p: any, level: number | null) => { const l = levelOf(minLevel, p); return level === null || l === undefined || l === level; };

function Pin({ map, feature, group, hidden, minLevel }: { map: maplibregl.Map; feature: any; group: string; hidden: boolean; minLevel: Map<string, number> }) {
  const p = feature.properties, coords = feature.geometry.coordinates as LngLat;
  const lines = [p.name, [p.floor, p.building && (p.building.length < 3 ? 'Building ' + p.building : p.building), p.door && 'nearest door ' + p.door].filter(Boolean).join(', '), p.detail,
    p.kind === 'door' && p.accessible ? 'Step-free door (check on site)' : '', p.near_door && p.poi === 'toilet-accessible' ? 'Near door ' + p.near_door : '', p.approx ? 'Approximate position' : ''].filter(Boolean) as string[];
  const icon = (group === 'services' && p.category === 'Food & drink' ? 'cup' : GROUPS.find((x) => x[0] === group)![2]) as IconName;
  const lv = levelOf(minLevel, p), lift = useMemo(() => lv === undefined ? undefined : { heightM: (lv - minLevel.get(p.building)! + 0.5) * FH, lat: coords[1] }, [lv, minLevel, p.building, coords]);
  return (
    <Marker map={map} lngLat={coords} tag="button" className={'pin ' + group} hidden={hidden} lift={lift} label={lines[0] + (p.floor ? ', ' + p.floor : '')}
      popup={<div className="pop">{lines.map((t, i) => (i ? <p key={i}>{t}</p> : <b key={i}>{t}</b>))}</div>}>
      {group === 'rooms' ? p.label : <Ico name={icon} />}
    </Marker>
  );
}
