#!/usr/bin/env python3
"""One-off generator: fills content/*.csv from the UNOG map PDF (page 2 tables) and the ungeneva.org directions page.
Run AFTER extract_pdf_map.py (needs door, gate and building positions). After this, edit the CSV files by hand; do not re-run
unless you want to start over. Everything generated is marked verified=no, except text copied from the UN website or your mock-up.
"""
import csv, json, math, re

M = json.load(open('public/data/campus-map.json'))['features']
DOORP = {f['properties']['id']: f['geometry']['coordinates'] for f in M if f['properties']['kind'] == 'door'}
GATEP = {f['properties']['id']: f['geometry']['coordinates'] for f in M if f['properties']['kind'] == 'gate'}
def centroid(bid):
    f = next(f for f in M if f['properties']['kind'] == 'building' and f['properties']['id'] == bid and f['properties']['part'] == 0)
    r = f['geometry']['coordinates'][0][:-1]; return [sum(p[0] for p in r) / len(r), sum(p[1] for p in r) / len(r)]
def metres(a, b): return math.hypot((b[0] - a[0]) * 111320 * math.cos(math.radians(a[1])), (b[1] - a[1]) * 110540)
WEB = 'https://www.ungeneva.org/en/about/practical-information/directions'
def roman(s):
    v = {'I': 1, 'V': 5, 'X': 10}; t = 0
    for i, c in enumerate(s): t += -v[c] if i + 1 < len(s) and v[c] < v[s[i + 1]] else v[c]
    return t
slug = lambda s: re.sub(r'[^a-z0-9]+', '-', s.lower()).strip('-')
lab = lambda n: 'Ground floor' if n == 0 else f'Floor {n}'

BUILD = [('grounds', 'Palais des Nations grounds', 'Grounds', 'Avenue de la Paix 14, 1211 Geneva 10', '', 'Outdoor paths, gates and bus/tram stops'),
         ('A', 'Building A', 'A', '', 'Offices and meeting rooms 8 a.m.-7 p.m. on working days', 'Assembly Hall, Concordia rooms, restaurants. Source: UNOG map 2022'),
         ('B', 'Building B', 'B', '', 'Library 8:30-17:30; Museum 9:00-17:00; Archives reading room 8:30-17:30', 'Library, UN Museum Geneva, Archives. Source: UNOG map 2022'),
         ('C', 'Building C', 'C', '', '', 'Council Chamber. Source: UNOG map 2022'), ('D', 'Building D', 'D', '', '', 'Door D9. Source: UNOG map 2022'),
         ('E', 'Building E', 'E', '', '', 'Conference rooms XVII-XXVII, bank, shops. Source: UNOG map 2022'),
         ('H', 'Building H', 'H', '', '', 'Door H60 (Plaza). Floors 0-2 are an ASSUMPTION: confirm'), ('S', 'Building S', 'S', '', '', 'SAFI, medical service, rooms S1-S5. Source: UNOG map 2022'),
         ('TEMPUS', 'Tempus', 'Tempus', '', 'Open 8 a.m.-7 p.m. (website)', 'Conference rooms Tempus 1-3'),
         ('PREGNY', 'Pregny Gate building', 'Pregny Gate', 'Avenue de la Paix 14', 'Visitors 8 a.m.-5 p.m. on working days', 'Reception and accreditation. Floors 0-1 and a lift are ASSUMED from the accessible toilets list (PDF: Main entrance)')]
LEVELS = {'grounds': [0], 'A': range(0, 9), 'B': range(0, 4), 'C': range(0, 5), 'D': [0], 'E': range(0, 7), 'H': range(0, 3), 'S': range(-1, 5), 'TEMPUS': [0], 'PREGNY': [0, 1]}
DOORB = {'TEMPUS': 'TEMPUS', 'A13': 'A', 'A15': 'A', 'A17': 'A', 'A18': 'A', 'B20': 'B', 'C6': 'C', 'C21': 'C', 'D9': 'D', 'E39': 'E', 'E40': 'E', 'H60': 'H', 'S1': 'S', 'S2': 'S'}
DOORL = {'TEMPUS': 0, 'A13': 2, 'A15': 2, 'A17': 2, 'A18': 1, 'B20': 1, 'C6': 1, 'C21': 1, 'D9': 0, 'E39': 2, 'E40': 1, 'H60': 1, 'S1': -1, 'S2': 0}   # entrance floor: from the PDF tables and website directions; to verify
ACCDOOR = {'C6', 'A15', 'H60'}           # PDF 2022: C6, A15, E40, H60. Website now: E40 closed; A11/H60 accessible. Only doors in both sources' spirit are kept.
LIFTB = {'A', 'C', 'E', 'H', 'PREGNY'}             # buildings with accessible toilets on upper floors, so a lift is ASSUMED
DNOTE = {'S1': 'Public door, open 8 a.m.-6 p.m. (website)', 'E40': 'Listed as closed on the website: check', 'H60': 'Electronic access control (badge)', 'A13': 'Guided tours service: Concordia Hall, 2nd floor of Building A', 'A15': 'Guided tours service: Concordia Hall, 2nd floor of Building A'}

DOORP['TEMPUS'] = centroid('TEMPUS')
M.append({'type': 'Feature', 'properties': {'kind': 'door', 'id': 'TEMPUS', 'name': 'Tempus entrance'}, 'geometry': {'type': 'Point', 'coordinates': DOORP['TEMPUS']}})
rooms, nodes, edges, floors = [], [], [], []
def node(i, b, f, t, n, ll): nodes.append([i, b, f, t, n, f'{ll[0]:.7f}', f'{ll[1]:.7f}'])
fid = lambda b, l: f'{b}-L{"m" + str(-l) if l < 0 else l}'
for b, lv in LEVELS.items():
    for l in lv: floors.append([fid(b, l), b, l, 'Outdoors' if b == 'grounds' else lab(l), ''])
def edge(a, b, dist, kind, acc, title='', text='', icon='', both='no', ver='no', src='generated from PDF/seed'):
    edges.append([a, b, '' if dist is None else dist, kind, 'yes' if acc else 'no', both, title, '|'.join(text) if isinstance(text, list) else text, icon, '', '', ver, src])

# --- outdoor nodes: gates and doors
node('g-peace', 'grounds', 'grounds-L0', 'entrance', 'Peace Gate', GATEP['peace']); node('g-pregny', 'grounds', 'grounds-L0', 'entrance', 'Pregny Gate', GATEP['pregny']); node('g-nations', 'grounds', 'grounds-L0', 'entrance', 'Nations Gate (exit)', GATEP['nations-exit'])
for d, b in DOORB.items():
    node('d-' + d, 'grounds', 'grounds-L0', 'entrance', 'Door ' + d, DOORP[d]); node('in-' + d, b, fid(b, DOORL[d]), 'junction', 'Inside Door ' + d, DOORP[d])
for b, lv in LEVELS.items():
    if b != 'grounds':
        for l in lv: node(f'h-{b}-{l}', b, fid(b, l), 'junction', f'{b} {lab(l)} hub', centroid(b))

node('in-PREGNY', 'PREGNY', fid('PREGNY', 0), 'junction', 'Inside the Pregny Gate building', centroid('PREGNY'))
edge('g-pregny', 'in-PREGNY', None, 'door', True, 'Enter the Pregny Gate building', ['Reception and accreditation are here.'], 'door'); edge('in-PREGNY', 'g-pregny', None, 'door', True)
edge('in-PREGNY', 'h-PREGNY-0', 5, 'walk', True); edge('h-PREGNY-0', 'in-PREGNY', 5, 'walk', True)

# --- gates and doors as selectable places
rooms += [['peace-gate', 'grounds', 'grounds-L0', '', 'Peace Gate', 'Gate', '', 'yes', 'entrance|Place des Nations', 'g-peace', 'yes', 'yes', 'Visitors and delegates 8 a.m.-5 p.m. weekdays; badge holders 7:30 a.m.-7:30 p.m. (website)'],
          ['pregny-gate', 'grounds', 'grounds-L0', '', 'Pregny Gate', 'Gate', '', 'yes', 'entrance|Avenue de la Paix|accreditation|badges', 'g-pregny', 'yes', 'yes', 'Badge issuance 8 a.m.-5 p.m.; Avenue de la Paix 14. Pregny Gate has a lift if needed (website)'],
          ['nations-gate', 'grounds', 'grounds-L0', '', 'Nations Gate (exit)', 'Gate', '', 'yes', 'exit', 'g-nations', 'no', 'yes', 'Exit only']]
for d, b in DOORB.items():
    rooms.append([f'door-{d.lower()}', b, fid(b, DOORL[d]), '', f'Door {d}', 'Door', '', 'yes' if d in ACCDOOR else 'no', d, 'd-' + d, 'yes', 'yes', DNOTE.get(d, '')])

# --- rooms: (id, building, floor, number, name, type, aliases, notes, nearest door)
def room(i, b, l, num, name, typ, al='', notes='', door='', acc='yes', start='yes'):
    node('r-' + i, b, fid(b, l), 'door', name, centroid(b)); rooms.append([i, b, fid(b, l), num, name, typ, '', acc, al, 'r-' + i, start, 'yes', notes])
    return i
ROOMS = []
for num, l, door in [('III', 1, 'C6'), ('V', 1, 'C6'), ('VI', 3, 'A13'), ('VII', 3, 'A13'), ('VIII', 3, 'A13'), ('IX', 3, 'A13'), ('X', 3, 'A15'), ('XI', 3, 'A15'), ('XII', 3, 'A15'), ('XIV', 1, 'A18'), ('XV', 2, 'A11'), ('XVI', 5, 'A13|A15')]:
    ROOMS.append(room(f'a-room-{num.lower()}', 'A', l, num, f'Room {num}', 'Conference room', f'Room {roman(num)}|{roman(num)}|{num}|Salle {num}', f'Nearest door: {door}'))
for k in range(1, 6): ROOMS.append(room(f'a-concordia-{k}', 'A', 2, f'Concordia {k}', f'Concordia {k}', 'Conference room', 'Concordia|Salle Concordia', 'Nearest door: A13|A15'))
ROOMS.append(room('assembly-hall', 'A', 3, '', 'Assembly Hall', 'Conference hall', 'Assembly|Salle des Assemblées', 'Nearest door: A13|A15'))
for num, l, door in [('I', 1, 'C6'), ('II', 1, 'C6'), ('IV', 3, 'C6')]: ROOMS.append(room(f'c-room-{num.lower()}', 'C', l, num, f'Room {num}', 'Conference room', f'Room {roman(num)}|{roman(num)}|{num}', f'Nearest door: {door}'))
ROOMS.append(room('council-chamber', 'C', 1, '', 'Council Chamber', 'Conference room', 'Council', 'Nearest door: C6'))
for num in ['XVII', 'XVIII', 'XIX', 'XX', 'XXI', 'XXII', 'XXIII', 'XXIV', 'XXV', 'XXVI', 'XXVII']: ROOMS.append(room(f'e-room-{num.lower()}', 'E', 3 if num in ('XIX', 'XX') else 1, num, f'Room {num}', 'Conference room', f'Room {roman(num)}|{roman(num)}|{num}', 'Nearest door: E40'))
for i, nm, l, hrs, al in [('b-library', 'Library', 1, '8:30-17:30', 'books|reading'), ('b-museum', 'United Nations Museum Geneva', 1, '9:00-17:00', 'museum|exhibition'), ('b-archives', 'Archives Reading Room', 3, '8:30-17:30', 'archives')]:
    ROOMS.append(room(i, 'B', l, '', nm, 'Library & museum', al, f'Open {hrs}. Nearest door: B20'))
for num, l in [('S1', 0), ('S2', 3), ('S3', 3), ('S4', 3), ('S5', 4)]: ROOMS.append(room(f's-room-{num.lower()}', 'S', l, num, f'Room {num}', 'Conference room', num, 'Nearest door: S2'))
for k in (1, 2, 3): ROOMS.append(room(f'tempus-{k}', 'TEMPUS', 0, f'Tempus {k}', f'Tempus {k}', 'Conference room', 'Tempus', 'Open 8 a.m.-7 p.m. (website)'))
ROOMS.append(room('s146', 'S', 1, 'S.146', 'Room S.146', 'Room', 'S146|S 146', 'From your mock-up'))
SERV = [(1, 'SAFI Shop / Post Office', 'S', -1, 'Shop', 'S1'), (2, 'Medical Service', 'S', 1, 'Medical', 'S1'), (3, 'Press Bar', 'C', 0, 'Food & drink', 'C6'), (4, 'Salon Suisse', 'C', 3, 'Food & drink', 'C6'),
        (5, 'Cafeteria', 'A', 0, 'Food & drink', 'A13|A15'), (6, 'Delegates Restaurant', 'A', 8, 'Food & drink', 'A13|A15'), (7, 'Concordia Bar', 'A', 2, 'Food & drink', 'A13|A15'), (8, 'Guided Tours / UN Stamps', 'E', 2, 'Visitor service', 'E39'),
        (9, 'Bookshop / Souvenirs', 'E', 2, 'Shop', 'E40'), (10, 'Serpent Bar / Pasta Corner', 'E', 1, 'Food & drink', 'E40'), (11, 'UBS Bank / UNFCU Bank', 'E', 2, 'Bank', 'E40'), (12, 'Palette Bar', 'E', 6, 'Food & drink', 'E40'),
        (13, "Grab 'n' Go", 'H', 2, 'Food & drink', 'H60'), (14, 'Client Support Centre', 'H', 1, 'Service', 'H60')]
for n, nm, b, l, typ, door in SERV: room(f'svc-{slug(nm)}', b, l, f'#{n}', nm, typ, 'service', f'Map pin {n}. Nearest door: {door}')
TOIL = [('A15', 'A', [0], 'near the Cafeteria'), ('A13', 'A', [2, 3, 5], ''), ('C6', 'C', [0, 1, 2, 3, 4], ''), ('E40', 'E', [1, 3, 6], ''), ('A17', 'A', [3], ''), ('B20', 'B', [0], ''), ('H60', 'H', [0, 1, 2], 'all floors (floor numbers assumed)'), ('TEMPUS', 'TEMPUS', [0], ''), ('PREGNY-GATE', 'PREGNY', [0, 1], 'at the main entrance (Pregny Gate)')]
for door, b, ls, nt in TOIL:
    for l in ls: room(f'wc-{slug(door)}-{l}', b, l, '', f'Accessible toilet, {BUILD[[x[0] for x in BUILD].index(b)][1]}, {lab(l).lower()}', 'Toilet', 'toilet|WC|restroom|bathroom|accessible toilet', f'Listed under Door {door} {nt}'.strip(), start='no')

# --- vertical links inside buildings (mesh) and room links
HAND_ROOMS = {'assembly-hall', 'a-concordia-1', 'a-concordia-2', 'a-concordia-3', 'a-concordia-4', 'a-concordia-5', 'a-room-xvi', 'a-room-xiv', 'a-room-x', 'a-room-xi', 'a-room-xii', 's146'}
HAND_V = {('S', -1, 0), ('S', 0, 1)}
for b, lv in LEVELS.items():
    lv = list(lv)
    for l1 in lv:
        for l2 in lv:
            if l1 == l2 or (b, l1, l2) in HAND_V or (b == 'S' and abs(l2 - l1) > 1): continue
            up = l2 > l1; n = abs(l2 - l1)
            edge(f'h-{b}-{l1}', f'h-{b}-{l2}', 4 * n, 'stairs', False, f'Take the stairs to {lab(l2).lower()}', [f'Go {"up" if up else "down"} to {lab(l2).lower()}.', 'Follow the staircase signs.'], 'stairs-up' if up else 'stairs-down')
            if b in LIFTB: edge(f'h-{b}-{l1}', f'h-{b}-{l2}', 3 * n, 'lift', True, f'Take the lift to {lab(l2).lower()}', [f'Go to {lab(l2).lower()}.', 'Follow the lift signs.'], 'lift')
for d, b in DOORB.items():
    h = f'h-{b}-{DOORL[d]}'
    if d != 'S1': edge('d-' + d, 'in-' + d, 8, 'door', d in ACCDOOR, f'Enter Building {b} through Door {d}', [f'Enter through Door {d}.', 'Wear your badge so security staff can see it.'], 'door')
    edge('in-' + d, h, 10, 'walk', True); edge(h, 'in-' + d, 10, 'walk', True); edge('in-' + d, 'd-' + d, 8, 'door', d in ACCDOOR)
for r in rooms:
    if r[9].startswith('r-'):
        i = r[0]; b = r[1]; l = int(r[2].split('-L')[1].replace('m', '-')); h = f'h-{b}-{l}'
        if i not in HAND_ROOMS: edge(h, r[9], 25, 'walk', True, f'Go to {r[4]}', [f'Follow the signs to {r[4]} on {lab(l).lower()}.'] + ([r[12]] if r[12].startswith('Nearest') else []), 'straight')
        edge(r[9], h, 25, 'walk', True)

# --- hand-written directions: your mock-up (Peace Gate to S.146) and the UN website (Pregny Gate to Building A rooms)
def interp(a, b, t): return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
for k, t in enumerate((.25, .5, .8), 1): node(f'deck-{k}', 'grounds', 'grounds-L0', 'junction', f'Path {k}', interp(GATEP['peace'], DOORP['S1'], t))
D = 'Visual_ideas.pptx'
edge('g-peace', 'deck-1', 6, 'walk', True, 'Enter via the Peace Gate', 'Scan your badge or QR code at the badge reader on the right-hand side of the turnstile, then proceed through the turnstile.', 'turnstile', ver='yes', src=D)
edge('deck-1', 'deck-2', 70, 'walk', True, 'Proceed down the path', 'Follow the accessible path from the turnstile.|Turn left at the intersection.', 'turn-left', ver='yes', src=D)
edge('deck-2', 'deck-3', 45, 'cross', True, 'Proceed down the path', 'Continue straight until you reach the crosswalk.|Cross the road to reach the sidewalk on the other side of the road.', 'cross', ver='yes', src=D)
edge('deck-3', 'd-S1', 30, 'walk', True, 'Cross the road', 'Turn right.|Cross the road to reach the sidewalk on the other side of the road.', 'turn-right', ver='yes', src=D)
edge('d-S1', 'in-S1', 8, 'door', True, 'Enter Building S', 'The door to Building S is located on your left-hand side.|At the entrance, there is a badge reader on the right-hand side of the turnstile.|Scan your badge or QR code at the badge reader, then proceed through the turnstile.', 'door', ver='yes', src=D)
edge('h-S--1', 'h-S-0', 12, 'stairs', False, 'Take the stairs', 'The stairs are located to your left-hand side.|Climb one flight of stairs to arrive at level 0.', 'stairs-up', ver='yes', src=D)
edge('h-S-0', 'h-S-1', 24, 'stairs', False, 'Take the stairs', 'On your right-hand side there are stairs going up.|Climb two flights of stairs to arrive at level 1.', 'stairs-up', ver='yes', src=D)
edge('h-S-1', 'r-s146', 15, 'walk', True, 'Turn left', 'At the top of the stairs, turn left.|Proceed down the corridor.|The door to room S.146 will be on your left-hand side.', 'turn-left', ver='yes', src=D)
edge('g-pregny', 'd-A15', None, 'walk', False, 'Walk to Door A15', 'After entering through Pregny Gate, continue straight. Cross the two consecutive yellow pedestrian paths.|Continue straight and walk down the stairs in front of you.|Enter the A building through door A15, which will be on your right.', 'straight', ver='yes', src=WEB)
A2 = 'in-A15'
edge(A2, 'r-assembly-hall', 60, 'stairs', False, 'Go to the Assembly Hall', 'Once inside the building, turn right.|Take staircase 16, which will be on your right, and go up one floor.|The Assembly Hall will be on your left.', 'stairs-up', ver='yes', src=WEB)
for k in range(1, 6): edge(A2, f'r-a-concordia-{k}', 40, 'walk', True, f'Go to Concordia {k}', 'The Concordia rooms are located on this level.', 'straight', ver='yes', src=WEB)
edge(A2, 'r-a-room-xvi', 80, 'lift', True, 'Go to Room XVI', 'Once inside the building, turn right and take Elevator 15, which will be on your left.|Go to the 5th floor.|Room XVI will be on your left.', 'lift', ver='yes', src=WEB)
edge(A2, 'r-a-room-xiv', 120, 'stairs', False, 'Go to Room XIV', 'Once inside the building, turn left, go to the end and then turn left.|Continue through the hallway in front of you until you reach staircase 17, which will be on your left.|Go down to floor 1 and continue straight. Room XIV (14) will be on your left.', 'stairs-down', ver='yes', src=WEB)
for n in ('x', 'xi', 'xii'): edge(A2, f'r-a-room-{n}', 110, 'stairs', False, f'Go to Room {n.upper()}', 'Once inside the building, turn right and take staircase 16, which will be on your right. Go up one floor.|Exit staircase 16 to your left, turn left in front of the Assembly Hall and turn left again at the star on the ground.|Follow hallway AB: rooms X to XII (10 to 12) are on your left, in order.', 'stairs-up', ver='yes', src=WEB)

# --- outdoor mesh between gates and doors (straight-line estimates; replace with real paths)
P = {'g-peace': GATEP['peace'], 'g-pregny': GATEP['pregny'], 'g-nations': GATEP['nations-exit'], **{'d-' + d: DOORP[d] for d in DOORB}}
skip = {frozenset(('g-peace', 'd-S1')), frozenset(('g-pregny', 'd-A15'))}
pairs, comp = set(), {k: k for k in P}
def find(x):
    while comp[x] != x: x = comp[x]
    return x
for a in P:
    for b in sorted(P, key=lambda b: metres(P[a], P[b]))[1:4]: pairs.add(frozenset((a, b)))
for _ in range(3):
    for p in pairs: a, b = tuple(p); comp[find(a)] = find(b)
    roots = {find(k) for k in P}
    if len(roots) == 1: break
    best = min(((metres(P[a], P[b]), a, b) for a in P for b in P if find(a) != find(b)))
    pairs.add(frozenset((best[1], best[2])))
for p in pairs:
    if p in skip: continue
    a, b = tuple(p); nm = lambda n: n[2:] if n.startswith('d-') else {'g-peace': 'Peace Gate', 'g-pregny': 'Pregny Gate', 'g-nations': 'Nations Gate'}[n]
    for x, y in ((a, b), (b, a)):
        edge(x, y, None, 'walk', True, f'Walk to {"Door " + nm(y) if y.startswith("d-") else nm(y)}', ['Follow the signs and paths on the grounds.', 'Estimated route: check on site.'], 'straight')

def w(name, head, rows):
    with open(f'content/{name}.csv', 'w', newline='', encoding='utf-8') as f: csv.writer(f).writerows([head] + rows)
w('buildings', ['id', 'name', 'short_name', 'address', 'opening_hours', 'notes'], [list(b) for b in BUILD])
w('floors', ['id', 'building', 'level', 'label', 'plan_image'], floors)
w('nodes', ['id', 'building', 'floor', 'type', 'name', 'lng', 'lat'], nodes)
w('rooms', ['id', 'building', 'floor', 'number', 'name', 'type', 'capacity', 'accessible', 'aliases', 'node', 'start', 'dest', 'notes'], rooms)
w('edges', ['from', 'to', 'distance_m', 'kind', 'accessible', 'both', 'title', 'text', 'icon', 'image', 'alt', 'verified', 'source'], edges)
# conference room pins: printed labels mapped to the rooms above, plus approximate pins for rooms the PDF does not label
RB = {r[0]: r for r in rooms}
LABEL = {**{n: f'a-room-{n.lower()}' for n in ['III', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIV', 'XV', 'XVI']}, **{n: f'c-room-{n.lower()}' for n in ['I', 'II', 'IV']},
         **{n: f'e-room-{n.lower()}' for n in ['XVII', 'XVIII', 'XIX', 'XX', 'XXI', 'XXII', 'XXIII', 'XXIV', 'XXV', 'XXVI', 'XXVII']}, **{f'S{k}': f's-room-s{k}' for k in range(1, 6)}, 'CONCORDIA': 'a-concordia-1', 'TEMPUS': 'tempus-1'}
SHORT = {'CONCORDIA': 'Concordia 1-5', 'TEMPUS': 'Tempus 1-3'}
flo = {f[0]: f[3] for f in floors}; LV = {f[0]: f[2] for f in floors}
def roompin(rid, label, ll, approx=False):
    r = RB[rid]; M.append({'type': 'Feature', 'properties': {'kind': 'poi', 'poi': 'room', 'id': rid, 'label': label, 'name': SHORT.get(label, r[4]), 'floor': flo[r[2]], 'level': LV[r[2]], 'building': r[1], 'detail': r[12], 'approx': approx}, 'geometry': {'type': 'Point', 'coordinates': ll}})
for f in [f for f in M if f['properties'].get('poi') == 'room-label']:
    M.remove(f); roompin(LABEL[f['properties']['label']], f['properties']['label'], f['geometry']['coordinates'])
for rid, lbl, b, dx, dy in [('assembly-hall', 'Assembly', 'A', 0, 0), ('council-chamber', 'Council', 'C', 0, 0), ('b-library', 'Library', 'B', 0, 0)]:
    c = centroid(b); roompin(rid, lbl, [c[0] + dx, c[1] + dy], True)
# names for the map pins
for f in M:
    p = f['properties']
    if p.get('poi') == 'service':
        s = next(s for s in SERV if s[0] == p['ref']); p.update(name=s[1], floor=lab(s[3]), level=s[3], building=s[2], category=s[4], door=s[5])
    if p['kind'] == 'building' and p['id'] in LEVELS:      # floors: the map stacks one slab per level
        lv = list(LEVELS[p['id']]); p.update(min_level=min(lv), max_level=max(lv), floor_h=3.2, height=round((max(lv) - min(lv) + 1) * 3.2, 1))
    if p.get('poi') == 'toilet-accessible':
        pc = centroid('PREGNY')
        if metres(f['geometry']['coordinates'], pc) < 45: p['near_door'] = 'PREGNY-GATE'
        t = [x for x in TOIL if x[0] == p.get('near_door')]
        if t: p['detail'] = f'Door {t[0][0]}: ' + ', '.join(lab(l).lower() for l in t[0][2]) + (f' ({t[0][3]})' if t[0][3] else '')
    if p['kind'] == 'door' and p['id'] in DNOTE: p['detail'] = DNOTE[p['id']]
    if p['kind'] == 'door': p['accessible'] = p['id'] in ACCDOOR
json.dump({'type': 'FeatureCollection', 'features': M}, open('public/data/campus-map.json', 'w'))
print(len(floors), 'floors', len(nodes), 'nodes', len(rooms), 'rooms', len(edges), 'edges')
