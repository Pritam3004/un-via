#!/usr/bin/env python3
"""Puts the campus on its real outdoor geometry from OpenStreetMap.

Inputs   content/map/pdf-campus-map.json   shapes and pins read from the UNOG PDF (good for *which* building is which, off by 10-30 m)
         content/map/osm-raw.json           real footprints, footpaths, entrances, gates (node scripts/fetch-osm.mjs)
         content/map/anchors.csv            positions you measured yourself; these always win (see docs/MAP.md)
Outputs  public/data/campus-map.json        what the 3D map draws
         content/nodes.csv                  lng/lat of gates, doors and hubs, so the route line follows the map
         content/map/outdoor-network.json   real footpath graph used by the route engine (read by scripts/build-content.mjs)

How it works: each PDF building is moved and turned (rigid fit, at most 35 m / 8 degrees) until it lies on the real footprint.
Its doors and pins move with it, and doors are then snapped to the real wall. Gates and doors that OpenStreetMap maps
(entrance / gate nodes) use the OSM position. Run: python scripts/refine-to-osm.py
"""
import csv, json, math, os, sys
from shapely.geometry import Polygon, Point, LineString, MultiPolygon, mapping
from shapely.ops import unary_union, nearest_points
from shapely import affinity

LON0, LAT0 = 6.14, 46.226
KX, KY = 111320 * math.cos(math.radians(LAT0)), 110540
to_m = lambda lon, lat: ((lon - LON0) * KX, (lat - LAT0) * KY)
to_ll = lambda x, y: (LON0 + x / KX, LAT0 + y / KY)
def poly_m(ring): return Polygon([to_m(*c) for c in ring]).buffer(0)
def geom_ll(g):
    def ring(r): return [list(map(lambda v: round(v, 7), to_ll(x, y))) for x, y in r.coords]
    if isinstance(g, MultiPolygon): g = max(g.geoms, key=lambda p: p.area)
    return {'type': 'Polygon', 'coordinates': [ring(g.exterior)] + [ring(i) for i in g.interiors]}

PDF = json.load(open('content/map/pdf-campus-map.json', encoding='utf8'))['features']
OSM = json.load(open('content/map/osm-raw.json', encoding='utf8'))['elements']
# Core of the campus. Everything outside is dropped so the map opens on the Palais, not on the whole district.
CORE = (6.1360, 46.2222, 6.1452, 46.2312)
inside = lambda lon, lat, pad=0: CORE[0] - pad <= lon <= CORE[2] + pad and CORE[1] - pad <= lat <= CORE[3] + pad

# ---------- OSM geometry
osm_b = [(e['id'], e['tags'], poly_m([(p['lon'], p['lat']) for p in e['geometry']])) for e in OSM
         if e['type'] == 'way' and 'building' in e.get('tags', {}) and len(e.get('geometry', [])) > 3]
osm_union = unary_union([g for _, _, g in osm_b if g.is_valid])
osm_nodes = [e for e in OSM if e['type'] == 'node']

# ---------- anchors you measured (id,lng,lat,note); optional
anchors = {}
if os.path.exists('content/map/anchors.csv'):
    for r in csv.DictReader(l for l in open('content/map/anchors.csv', encoding='utf8') if not l.startswith('#')):
        if r['lng'].strip() and r['lat'].strip(): anchors[r['id'].strip()] = (float(r['lng']), float(r['lat']))

# ---------- rigid fit of every PDF building onto the real footprints
def score(poly, target):
    if poly.is_empty: return 0
    i = poly.intersection(target).area
    return i / (poly.union(target).area or 1)
def fit(poly, reach=35, turn=8):
    c = poly.centroid; local = osm_union.intersection(poly.buffer(reach + 5))
    if local.is_empty or local.area < 0.2 * poly.area: return (0, 0, 0), 0.0, 0.0
    best = (score(poly, local), 0, 0, 0); base = best[0]
    def search(dx0, dy0, r0, span, step, rspan, rstep):
        nonlocal best
        n = int(span / step); m = int(rspan / rstep)
        for ix in range(-n, n + 1):
            for iy in range(-n, n + 1):
                for ir in range(-m, m + 1):
                    dx, dy, r = dx0 + ix * step, dy0 + iy * step, r0 + ir * rstep
                    if abs(dx) > reach or abs(dy) > reach or abs(r) > turn: continue
                    s = score(affinity.translate(affinity.rotate(poly, r, origin=c), dx, dy), local)
                    if s > best[0]: best = (s, dx, dy, r)
    search(0, 0, 0, min(30, reach), 3 if reach > 12 else 1.5, min(6, turn), 2 if turn > 3 else 1)
    search(best[1], best[2], best[3], 3, 0.75, 2, 0.5)
    return (best[1], best[2], best[3]), best[0], base
def apply(tf, pt, origin):
    (dx, dy, r), (cx, cy) = tf, origin
    a = math.radians(r); x, y = pt[0] - cx, pt[1] - cy
    return (cx + x * math.cos(a) - y * math.sin(a) + dx, cy + x * math.sin(a) + y * math.cos(a) + dy)

buildings, tfs, report = {}, {}, []
for f in PDF:
    p = f['properties']
    if p['kind'] != 'building': continue
    buildings.setdefault(p['id'], []).append((f, poly_m(f['geometry']['coordinates'][0])))
def tf_apply(g, steps):
    for (dx, dy, r), o in steps: g = affinity.translate(affinity.rotate(g, r, origin=o), dx, dy)
    return g
def tf_point(pt, steps):
    for t, o in steps: pt = apply(t, pt, o)
    return pt
# These have their own named footprint in OpenStreetMap, so use it as is.
OSM_DIRECT = {'villa-bocage': 72569748, 'villa-pelouse': 72569750, 'annexes-bocage': 72569783, 'dependance-pelouse': 74879716, 'TEMPUS': 952329107, 'E': 583876551}
# Stage 1: the Palais complex (A, B, C, D, S) is ONE merged polygon in OpenStreetMap, so fit it as one piece first.
COMPLEX = ['A', 'B', 'C', 'D', 'S']
cgeo = unary_union([g for b in COMPLEX for _, g in buildings.get(b, [])]); cc = cgeo.centroid
ctf, cs, cbase = fit(cgeo, 40, 8)
stage1 = [(ctf, (cc.x, cc.y))] if cs >= cbase + 0.05 else []
report.append(('complex A-D+S', round(cs, 2), round(cbase, 2), tuple(round(v, 1) for v in ctf)))
out_feats = []
for bid, parts in buildings.items():
    pre = stage1 if bid in COMPLEX else []
    main = next((g for f, g in parts if f['properties'].get('part') == 0), parts[0][1])
    whole = tf_apply(unary_union([g for _, g in parts]), pre)
    # Stage 2: each building alone, small corrections only
    if bid in COMPLEX: tf, s_, base = fit(whole, 12, 4)
    else: tf, s_, base = (0, 0, 0), 0, 1                  # small outlying buildings: never guess, see OSM_DIRECT / anchors
    own = [(tf, (whole.centroid.x, whole.centroid.y))] if s_ >= base + 0.03 else []
    steps = pre + own
    final = tf_apply(whole, own); score_ = score(final, osm_union.intersection(final.buffer(5)))
    ok = score_ >= 0.4
    tfs[bid] = steps; report.append((bid, round(score_, 2), 'fit' if steps else 'unchanged', [tuple(round(v, 1) for v in t) for t, _ in steps]))
    for f, g in parts:
        g2 = tf_apply(g, steps)
        if bid in OSM_DIRECT:
            g2 = next(gg for i, _, gg in osm_b if i == OSM_DIRECT[bid]); ok = True
        elif ok:                                            # take the exact wall line from OpenStreetMap
            clipped = g2.intersection(osm_union.buffer(1.0))
            if not clipped.is_empty and clipped.area > 0.7 * g2.area: g2 = clipped
        nf = json.loads(json.dumps(f)); nf['geometry'] = geom_ll(g2); nf['properties']['aligned'] = bool(ok)
        out_feats.append(nf)
bgeo = {}
for f in out_feats:
    g = poly_m(f['geometry']['coordinates'][0]); bgeo.setdefault(f['properties']['id'], []).append(g)
bunion = {k: unary_union(v) for k, v in bgeo.items()}

# ---------- context: every other real building in the core, drawn as grey blocks
mapped = unary_union(list(bunion.values()))
for oid, t, g in osm_b:
    lon, lat = to_ll(g.centroid.x, g.centroid.y)
    if not inside(lon, lat) or not g.is_valid or g.area < 25: continue
    if g.intersection(mapped).area > 0.5 * g.area: continue
    lv = t.get('building:levels'); h = float(lv) * 3.2 if lv and lv.replace('.', '').isdigit() else (6.0 if g.area < 80 else 10.0)
    out_feats.append({'type': 'Feature', 'properties': {'kind': 'context', 'name': t.get('name', ''), 'height': round(h, 1), 'color': '#d9dde0', 'osm': oid}, 'geometry': geom_ll(g)})

# ---------- doors, gates, pins
DOORB = {'TEMPUS': 'TEMPUS', 'A13': 'A', 'A15': 'A', 'A17': 'A', 'A18': 'A', 'B20': 'B', 'C6': 'C', 'C21': 'C', 'D9': 'D', 'E39': 'E', 'E40': 'E', 'H60': 'H', 'S1': 'S', 'S2': 'S'}
def osm_near(lon, lat, ref=None, maxd=25, kinds=('entrance',)):
    x, y = to_m(lon, lat); best = None
    for n in osm_nodes:
        t = n.get('tags', {})
        if not any(k in t for k in kinds): continue
        if ref and t.get('ref') != ref: continue
        d = math.hypot(*(a - b for a, b in zip(to_m(n['lon'], n['lat']), (x, y))))
        if d <= maxd and (best is None or d < best[0]): best = (d, n)
    return best[1] if best else None
def moved(bid, lon, lat):
    if bid not in tfs: return lon, lat
    return to_ll(*tf_point(to_m(lon, lat), tfs[bid]))
def nearest_building(lon, lat, maxd=40):
    p = Point(*to_m(lon, lat)); best = None
    for k, g in bunion.items():
        d = g.distance(p)
        if d <= maxd and (best is None or d < best[0]): best = (d, k)
    return best[1] if best else None

door_pos, src = {}, {}
for f in PDF:
    p = f['properties']; lon, lat = f['geometry']['coordinates'] if f['geometry']['type'] == 'Point' else (0, 0)
    if p['kind'] == 'door':
        bid = DOORB[p['id']]; lon, lat = moved(bid, lon, lat); how = 'building fit'
        o = osm_near(lon, lat, ref=p['id'], maxd=80 if p['id'] in ('A17', 'E39', 'E40') else 25) if p['id'] in ('A17', 'E39', 'E40', 'B20') else None  # these refs are mapped in OSM (B20 is tagged on many nodes: only trust a close one)
        if o: lon, lat, how = o['lon'], o['lat'], 'OpenStreetMap entrance'
        elif bid in bunion:                              # put it on the wall
            wall = nearest_points(bunion[bid].exterior if bunion[bid].geom_type == 'Polygon' else bunion[bid].convex_hull.exterior, Point(*to_m(lon, lat)))[0]
            if wall.distance(Point(*to_m(lon, lat))) < 30: lon, lat = to_ll(wall.x, wall.y); how += ', snapped to wall: CONFIRM'
        if p['id'] in anchors: lon, lat = anchors[p['id']]; how = 'measured (anchors.csv)'
        door_pos[p['id']] = (lon, lat); src[p['id']] = how
    elif p['kind'] == 'gate':
        gid = {'pregny': 'pregny', 'nations-exit': 'nations-exit', 'peace': 'peace'}[p['id']]
        how = 'PDF position (unconfirmed)'
        o = osm_near(lon, lat, maxd=30, kinds=('entrance', 'barrier')) if gid != 'peace' else None
        if o: lon, lat, how = o['lon'], o['lat'], 'OpenStreetMap gate'
        if gid in anchors or p['id'] in anchors: lon, lat = anchors.get(gid, anchors.get(p['id'])); how = 'measured (anchors.csv)'
        door_pos['gate:' + gid] = (lon, lat); src['gate:' + gid] = how
# a template for the positions you measure yourself; never overwritten once it exists
if not os.path.exists('content/map/anchors.csv'):
    with open('content/map/anchors.csv', 'w', newline='', encoding='utf8') as fh:
        fh.write('# Measured positions win over everything. Fill lng and lat (decimal degrees, WGS84) for any door or gate that is in the wrong place.\n')
        fh.write('# How: open the place in Google Maps (satellite), right-click the exact spot, click the coordinates at the top of the menu: it copies "lat, lng". Mind the order: this file wants lng first.\n')
        w = csv.writer(fh); w.writerow(['id', 'name', 'estimated_lng', 'estimated_lat', 'how_estimated', 'lng', 'lat', 'note'])
        for k, (lo, la) in door_pos.items():
            w.writerow([k.replace('gate:', ''), k.replace('gate:', 'Gate ') if k.startswith('gate:') else 'Door ' + k, f'{lo:.7f}', f'{la:.7f}', src[k], '', '', ''])

for f in PDF:
    p = f['properties']; k = p['kind']
    if k in ('building', 'land', 'path'): continue
    nf = json.loads(json.dumps(f))
    if k == 'door': nf['geometry']['coordinates'] = list(door_pos[p['id']]); nf['properties']['position'] = src[p['id']]
    elif k == 'gate': nf['geometry']['coordinates'] = list(door_pos['gate:' + p['id']]); nf['properties']['position'] = src['gate:' + p['id']]
    elif f['geometry']['type'] == 'Point':
        lon, lat = f['geometry']['coordinates']; b = p.get('building') if p.get('building') in tfs else nearest_building(lon, lat)
        nf['geometry']['coordinates'] = [round(v, 7) for v in moved(b, lon, lat)]; nf['properties']['approx'] = True
    out_feats.append(nf)

# ---------- ground: parks and water from OSM, paths from OSM
def way_poly(e):
    g = [(p['lon'], p['lat']) for p in e['geometry']]
    return poly_m(g) if len(g) > 3 and g[0] == g[-1] else None
CLASS = lambda t: 'water' if t.get('natural') == 'water' or t.get('waterway') == 'riverbank' else 'park'
for e in OSM:
    t = e.get('tags', {})
    if e['type'] != 'way' or 'building' in t or 'highway' in t: continue
    g = way_poly(e)
    if g is None or not g.is_valid or g.area < 40: continue
    lon, lat = to_ll(g.centroid.x, g.centroid.y)
    if inside(lon, lat, 0.004): out_feats.append({'type': 'Feature', 'properties': {'kind': 'land', 'class': CLASS(t)}, 'geometry': geom_ll(g)})
FOOT = {'footway', 'pedestrian', 'path', 'steps', 'service', 'residential', 'living_street', 'cycleway', 'track', 'unclassified', 'tertiary', 'secondary', 'primary'}
paths = []
for e in OSM:
    t = e.get('tags', {})
    if e['type'] != 'way' or t.get('highway') not in FOOT: continue
    pts = [(p['lon'], p['lat']) for p in e['geometry']]
    if not any(inside(*q, pad=0.0008) for q in pts): continue
    paths.append((e, pts))
    out_feats.append({'type': 'Feature', 'properties': {'kind': 'path', 'highway': t['highway'], 'width': 3.2 if t['highway'] in ('footway', 'pedestrian', 'path', 'steps') else 4.5},
                      'geometry': {'type': 'LineString', 'coordinates': [[round(a, 7), round(b, 7)] for a, b in pts]}})

json.dump({'type': 'FeatureCollection', 'features': out_feats}, open('public/data/campus-map.json', 'w'))

# ---------- the real footpath graph for routing
# Nodes are OSM junctions; edges carry metres, whether they have steps and whether a wheelchair can use them.
# Straight stretches are simplified (1 m tolerance) so the file stays small; junctions are always kept.
NODE_ID = lambda lon, lat: f'{lon:.6f},{lat:.6f}'
def blocked(t): return t.get('access') == 'no' or t.get('foot') == 'no'   # 'private' stays: the whole campus is badge-controlled, the app is for people who are inside
usable = [(e, pts) for e, pts in paths if e['tags']['highway'] not in ('primary', 'secondary', 'tertiary', 'cycleway') and not blocked(e['tags'])]
use_count = {}
for _, pts in usable:
    for q in set(pts): use_count[q] = use_count.get(q, 0) + 1
net_edges = {}
def add_edge(a, b, d, steps, acc, name):
    ka, kb = NODE_ID(*a), NODE_ID(*b)
    if ka != kb and d > 0.05: net_edges[(ka, kb) if ka < kb else (kb, ka)] = [ka, kb, round(d, 2), steps, acc, name, a, b]
for e, pts in usable:
    t = e['tags']; steps = 1 if t['highway'] == 'steps' else 0
    acc = 0 if steps or t.get('wheelchair') == 'no' or t.get('incline') == 'steep' or t.get('surface') in ('sand', 'grass', 'dirt', 'ground', 'grass_paver') else 1
    cut = [0] + [i for i in range(1, len(pts) - 1) if use_count[pts[i]] > 1] + [len(pts) - 1]
    for i, j in zip(cut, cut[1:]):
        seg = [to_m(*q) for q in pts[i:j + 1]]
        line = LineString(seg).simplify(1.0, preserve_topology=False) if len(seg) > 2 else LineString(seg)
        simple = [to_ll(*c) for c in line.coords]
        for u, v, mu, mv in zip(simple, simple[1:], line.coords, list(line.coords)[1:]):
            add_edge(u, v, math.hypot(mv[0] - mu[0], mv[1] - mu[1]), steps, acc, t.get('name', ''))
# keep only the largest connected piece, so every gate and door can reach every other one
parent = {}
def find(x):
    while parent.setdefault(x, x) != x: parent[x] = parent[parent[x]]; x = parent[x]
    return x
for k in net_edges.values(): parent[find(k[0])] = find(k[1])
from collections import Counter
big = Counter(find(k[0]) for k in net_edges.values()).most_common(1)[0][0]
kept = [k for k in net_edges.values() if find(k[0]) == big]
net_nodes = {}
for k in kept: net_nodes[k[0]] = k[6]; net_nodes[k[1]] = k[7]
json.dump({'nodes': {k: [round(v[0], 7), round(v[1], 7)] for k, v in net_nodes.items()}, 'edges': [k[:6] for k in kept]}, open('content/map/outdoor-network.json', 'w'), separators=(',', ':'))
net_edges = kept

# ---------- nodes.csv: coordinates of gates, doors, hubs and room nodes
cent = {k: (v.centroid.x, v.centroid.y) for k, v in bunion.items()}
cll = {k: to_ll(*v) for k, v in cent.items()}
gate_of = {'g-peace': 'gate:peace', 'g-pregny': 'gate:pregny', 'g-nations': 'gate:nations-exit'}
rows = list(csv.reader(open('content/nodes.csv', encoding='utf8'))); head, body = rows[0], rows[1:]
pos = lambda i: (door_pos[gate_of[i]] if i in gate_of else door_pos[i[2:]] if i.startswith('d-') else door_pos[i[3:]] if i.startswith('in-') and i[3:] in door_pos else None)
for r in body:
    nid, b = r[0], r[1]; p = pos(nid)
    if p is None and nid == 'in-PREGNY': p = cll.get('PREGNY')
    if p is None and nid.startswith('deck-'):
        t = {'deck-1': .25, 'deck-2': .5, 'deck-3': .8}[nid]; a, c = door_pos['gate:peace'], door_pos['S1']; p = (a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t)
    if p is None and b in cll: p = cll[b]
    if p: r[5], r[6] = f'{p[0]:.7f}', f'{p[1]:.7f}'
csv.writer(open('content/nodes.csv', 'w', newline='', encoding='utf8')).writerows([head] + body)

print('building fits (id, IoU after, IoU before, dx dy rot):')
for r in report: print('  ', *r)
print('positions:'); [print('  ', k, '%.6f %.6f' % v, '-', src[k]) for k, v in door_pos.items()]
print(len(paths), 'paths,', len(net_nodes), 'network nodes,', len(net_edges), 'network edges (largest connected piece)')
