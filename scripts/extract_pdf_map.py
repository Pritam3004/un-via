#!/usr/bin/env python3
"""Extract buildings, doors, gates and points of interest from the UNOG "Palais des Nations" map PDF (page 2 is vector).
Writes public/data/campus-map.json (GeoJSON, WGS84). Needs: pip install pdfplumber

  python scripts/extract_pdf_map.py path/to/Palais_des_Nations_Map.pdf

The PDF has no coordinates, so shapes are placed with content/map/calibration.json (anchor, scale, rotation).
These values are ESTIMATES. Calibrate them with 2 known points (see docs/MAP.md); replace this file with your QGIS export when ready.
"""
import json, math, re, sys
import pdfplumber

CAL = json.load(open('content/map/calibration.json'))
S = CAL['metres_per_pt']; TH = math.radians(CAL['bearing_of_page_right_deg'])
AX, AY = CAL['anchor_pt']; LNG0, LAT0 = CAL['anchor_lnglat']

def geo(x, y):
    dx, dy = (x - AX) * S, (y - AY) * S
    e = dx * math.sin(TH) + dy * math.sin(TH + math.pi / 2)    # page-right has bearing TH, page-down has bearing TH+90
    n = dx * math.cos(TH) + dy * math.cos(TH + math.pi / 2)
    return [round(LNG0 + e / (111320 * math.cos(math.radians(LAT0))), 7), round(LAT0 + n / 110540, 7)]

def simplify(pts, tol=0.8):
    if len(pts) < 3: return pts
    (x1, y1), (x2, y2) = pts[0], pts[-1]; d = math.hypot(x2 - x1, y2 - y1) or 1e-9
    i, m = max(((k, abs((y2 - y1) * pts[k][0] - (x2 - x1) * pts[k][1] + x2 * y1 - y2 * x1) / d) for k in range(1, len(pts) - 1)), key=lambda t: t[1], default=(0, 0))
    return simplify(pts[:i + 1], tol)[:-1] + simplify(pts[i:], tol) if m > tol else [pts[0], pts[-1]]

def ring(o):
    pts = [(round(x, 1), round(y, 1)) for x, y in o['pts']]
    out = [p for k, p in enumerate(pts) if k == 0 or p != pts[k - 1]]
    if out[0] != out[-1]: out.append(out[0])
    s = simplify(out[:-1] + [out[0]]) if len(out) > 4 else out
    return s if len(s) >= 4 else out

pdf = pdfplumber.open(sys.argv[1]); p = pdf.pages[1]
MAPH = 700                                   # map area is above this y; tables are below
shapes = [o for o in p.curves + p.rects if o.get('fill') and o.get('non_stroking_color') and o['top'] < MAPH]
col = lambda o: tuple(round(x, 2) for x in o['non_stroking_color'])
words = [w for w in p.extract_words() if w['top'] < MAPH]
feats = []

# Main buildings are colour-coded in the PDF. (id, name, colour, min size ratio, estimated height in metres)
MAIN = [('A', 'Building A', (0.67, 0.57, 0.52), .04, 27), ('B', 'Building B', (0.55, 0.61, 0.58), .04, 12), ('C', 'Building C', (0.54, 0.56, 0.66), .04, 15),
        ('D', 'Building D', (0.78, 0.68, 0.73), .04, 10), ('E', 'Building E', (0.82, 0.63, 0.61), .03, 21), ('H', 'Building H', (0.61, 0.72, 0.82), .5, 18),
        ('S', 'Building S', (0.8, 0.79, 0.61), .04, 18)]
for bid, name, c, ratio, h in MAIN:
    ss = [o for o in shapes if col(o) == c and o['x1'] - o['x0'] > 12 and o['bottom'] - o['top'] > 12]
    big = max(((o['x1'] - o['x0']) * (o['bottom'] - o['top']) for o in ss), default=0)
    for k, o in enumerate(sorted([o for o in ss if (o['x1'] - o['x0']) * (o['bottom'] - o['top']) >= ratio * big], key=lambda o: -(o['x1'] - o['x0']) * (o['bottom'] - o['top']))):
        feats.append({'type': 'Feature', 'properties': {'kind': 'building', 'id': bid, 'name': name, 'part': k, 'height': h, 'color': '#' + ''.join('%02x' % int(v * 255) for v in c)}, 'geometry': {'type': 'Polygon', 'coordinates': [[geo(*q) for q in ring(o)]]}})

# Other (grey) buildings: matched by position/size, named from the map labels.
OTHER = [((230, 353, 88, 33), 'TEMPUS', 'Tempus', 12), ((859, 173, 35, 95), 'PREGNY', 'Pregny Gate building', 6), ((1212, 39, 186, 52), 'annexes-bocage', 'Annexes Le Bocage', 10),
         ((1172, 213, 85, 31), 'villa-bocage', 'Villa Le Bocage', 8), ((1407, 208, 24, 33), 'villa-fenetre', 'Villa La Fenêtre', 8), ((45, 241, 43, 36), 'villa-feuillantines', 'Villa Les Feuillantines', 8),
         ((1564, 503, 56, 63), 'dependance-pelouse', 'Dépendance La Pelouse', 8), ((431, 656, 184, 69), 'mail-centre', 'Mail Centre', 8), ((1314, 644, 218, 51), 'villa-pelouse', 'Villa La Pelouse', 8)]
for (x, y, w, h), bid, name, ht in OTHER:
    o = next((o for o in shapes if abs(o['x0'] - x) < 5 and abs(o['top'] - y) < 5 and abs(o['x1'] - o['x0'] - w) < 6 and abs(o['bottom'] - o['top'] - h) < 6), None)
    if o: feats.append({'type': 'Feature', 'properties': {'kind': 'building', 'id': bid, 'name': name, 'part': 0, 'height': ht, 'color': '#c9d1d9'}, 'geometry': {'type': 'Polygon', 'coordinates': [[geo(*q) for q in ring(o)]]}})
    else: print('WARN: shape not found for', name)

# Real footprints: where an OpenStreetMap building clearly matches a PDF building, use its exact outline (see docs/MAP.md)
import os
OSMF = {'E': 'way/583876551', 'H': 'relation/11635903', 'TEMPUS': 'way/952329107', 'annexes-bocage': 'way/72569783', 'PREGNY': 'way/71943006'}
if os.path.exists('content/map/osm-buildings.geojson'):
    osm = {f['id']: f for f in json.load(open('content/map/osm-buildings.geojson'))['features']}
    for bid, oid in OSMF.items():
        old = next((f for f in feats if f['properties']['kind'] == 'building' and f['properties']['id'] == bid and f['properties']['part'] == 0), None)
        if not old or oid not in osm: continue
        g = osm[oid]['geometry']; geom = g if g['type'] == 'Polygon' else {'type': 'Polygon', 'coordinates': max(g['coordinates'], key=lambda c: len(c[0]))}
        feats[feats.index(old)] = {'type': 'Feature', 'properties': {**old['properties'], 'source': 'OpenStreetMap ' + oid}, 'geometry': geom}
pt = lambda x, y: {'type': 'Point', 'coordinates': geo(x, y)}
def add(kind, props, x, y): feats.append({'type': 'Feature', 'properties': {'kind': kind, **props}, 'geometry': pt(x, y)})

# Doors: label text such as A15, C6, S1 (S1/S2 labels left of x=360 are doors, others are room names)
for w in words:
    t = w['text']
    if re.fullmatch(r'[ABCDEHS]\d{1,2}', t) and not (t[0] == 'S' and w['x0'] > 360):
        add('door', {'id': t, 'name': 'Door ' + t}, (w['x0'] + w['x1']) / 2, (w['top'] + w['bottom']) / 2)
# Gates (positions read from the PDF drawing: gate houses and arrows)
for gid, name, x, y in [('peace', 'Peace Gate (entrance)', 211, 402), ('pregny', 'Pregny Gate', 850, 185), ('nations-exit', 'Nations Gate (exit)', 200, 545)]:
    add('gate', {'id': gid, 'name': name}, x, y)

# Icons: cluster tiny shapes of one colour into one point each
def clusters(colour, minw=0, r=14):
    pts = [((o['x0'] + o['x1']) / 2, (o['top'] + o['bottom']) / 2) for o in shapes if col(o) == colour and o['x1'] - o['x0'] < 40]
    out = []
    for q in pts:
        for c in out:
            if math.hypot(c[0] / c[2] - q[0], c[1] / c[2] - q[1]) < r: c[0] += q[0]; c[1] += q[1]; c[2] += 1; break
        else: out.append([q[0], q[1], 1])
    return [(c[0] / c[2], c[1] / c[2], c[2]) for c in out]
doors = [f for f in feats if f['properties']['kind'] == 'door']
labels = {w['text'] for w in words}
for x, y, n in clusters((0.0, 0.62, 0.89)):            # blue squares: accessibility icons
    if n < 3: continue
    near = min(((math.hypot(x - ((w['x0'] + w['x1']) / 2), y - ((w['top'] + w['bottom']) / 2)), w['text']) for w in words if re.fullmatch(r'[ABCDEHS]\d{1,2}|TEMPUS', w['text']) and not (w['text'][0] == 'S' and w['x0'] > 360)), default=(999, ''))
    add('poi', {'poi': 'toilet-accessible', 'name': 'Accessible toilet', 'near_door': near[1], 'near_m': round(near[0] * S)}, x, y)
for x, y, n in clusters((0.95, 0.7, 0.0)):             # yellow: smoking shelters
    if n >= 3: add('poi', {'poi': 'smoking', 'name': 'Smoking shelter'}, x, y)
for x, y, n in clusters((0.29, 0.36, 0.4), r=22):      # dark grey: public transport and taxis
    if n < 3: continue
    lab = min(((math.hypot(x - w['x0'], y - w['top']), w['text']) for w in words if w['text'] in ('APPIA', 'NATIONS', 'TAXIS')), default=(999, 'Transport'))
    add('poi', {'poi': 'taxi' if lab[1] == 'TAXIS' else 'transport', 'name': {'APPIA': 'Appia stop', 'NATIONS': 'Nations stop / Place des Nations', 'TAXIS': 'Taxis'}.get(lab[1], 'Transport')}, x, y)
add('poi', {'poi': 'landmark', 'name': 'Red Cross'}, 921, 37)
# Numbered service pins (1-14 on the map); names come from content/seed
for w in words:
    if re.fullmatch(r'\d{1,2}', w['text']) and 1 <= int(w['text']) <= 14 and w['x0'] > 350:
        add('poi', {'poi': 'service', 'ref': int(w['text'])}, (w['x0'] + w['x1']) / 2, w['bottom'] + 10)

# Ground: park, built-up blocks and water are filled shapes; paths are beige strokes. Roads are the empty space between them.
LAND = {(0.84, 0.88, 0.78): 'park', (0.96, 0.97, 0.96): 'urban', (0.9, 0.92, 0.94): 'water', (0.86, 0.87, 0.9): 'water'}
for o in p.curves + p.rects:
    k = col(o) if o.get('fill') and o.get('non_stroking_color') else None
    area = (o['x1'] - o['x0']) * (o['bottom'] - o['top'])
    if k in LAND and o['top'] < 722 and 150 < area < 900000 and len(o.get('pts', [])) >= 3:
        feats.append({'type': 'Feature', 'properties': {'kind': 'land', 'class': LAND[k]}, 'geometry': {'type': 'Polygon', 'coordinates': [[geo(*q) for q in ring(o)]]}})
for o in p.curves + p.lines:
    if o['top'] < 722 and o.get('stroke') and not o.get('fill') and o.get('stroking_color') and tuple(round(x, 2) for x in o['stroking_color']) == (0.95, 0.93, 0.91) and len(o.get('pts', [])) >= 2:
        line = simplify([(round(x, 1), round(y, 1)) for x, y in o['pts']], 1.5)
        feats.append({'type': 'Feature', 'properties': {'kind': 'path', 'width': round(o.get('linewidth', 2) * S, 1)}, 'geometry': {'type': 'LineString', 'coordinates': [geo(*q) for q in line]}})
# Conference room labels printed on the buildings (roman numerals, S1-S5, Concordia, Tempus)
ROMAN = re.compile(r'^(I|II|III|IV|V|VI|VII|VIII|IX|X|XI|XII|XIV|XV|XVI|XVII|XVIII|XIX|XX|XXI|XXII|XXIII|XXIV|XXV|XXVI|XXVII)$')
seen = set()
for w in words:
    t, cx, cy = w['text'], (w['x0'] + w['x1']) / 2, (w['top'] + w['bottom']) / 2
    if (ROMAN.match(t) and not (t == 'V' and cy < 300) or (re.fullmatch(r'S[1-5]', t) and w['x0'] > 360) or t in ('CONCORDIA', 'TEMPUS')) and t not in seen:
        seen.add(t); add('poi', {'poi': 'room-label', 'label': t}, cx, cy)
json.dump({'type': 'FeatureCollection', 'features': feats}, open('public/data/campus-map.json', 'w'))
from collections import Counter
print(Counter((f['properties']['kind'], f['properties'].get('poi', '')) for f in feats))
