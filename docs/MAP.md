# The 3D campus map

The Map icon (top right of every screen) opens a 3D view of the grounds: extruded buildings, the current route, and layers for accessible toilets, food and shops, services, doors and gates, transport and smoking shelters. Tap a pin for details.

## Where the data comes from (outside map)
The outdoor map is built from **real OpenStreetMap data** (c) OpenStreetMap contributors, ODbL, and the UNOG visitor-map PDF is only used to know *which* building is which.

```
node scripts/fetch-osm.mjs        # downloads buildings, footpaths, entrances, gates, parks, water  -> content/map/osm-raw.json
python scripts/refine-to-osm.py   # fits the PDF buildings onto the real footprints, snaps doors, builds the footpath network
npm run dev                       # build-content links gates and doors to the footpath network
```
`refine-to-osm.py` reads `content/map/pdf-campus-map.json` (the PDF-derived shapes and pins) and writes `public/data/campus-map.json`, the gate/door/hub coordinates in `content/nodes.csv`, and `content/map/outdoor-network.json`. To regenerate the PDF-derived input from scratch see `scripts/extract_pdf_map.py` and `scripts/seed_unog.py` (needs `pip install pdfplumber`).

What is accurate today
- **Building footprints** follow the real walls (OpenStreetMap). The Palais complex (A, B, C, D, S) is one merged polygon in OpenStreetMap, so it was fitted as one piece (moved about 8 m) and then each building was nudged. The big hall to the east of Building A is drawn as a grey block because the PDF has no separate shape for it.
- **Footpaths** are the real OpenStreetMap footpaths. Routes between gates and doors follow them, so distances are real, not straight lines.
- **E39, E40, A17, B20 and the Pregny Gate** use the position mapped in OpenStreetMap.
- **Every other door and gate** is an estimate (marked `CONFIRM` in `content/map/anchors.csv`). Peace Gate and Nations Gate come from the PDF and are not confirmed.

## Fixing a position: `content/map/anchors.csv`
Fill `lng` and `lat` for any door or gate that is in the wrong place, then run `python scripts/refine-to-osm.py` again. Measured values always win. Right-click the exact spot in Google Maps (satellite): the first menu line is `lat, lng`; this file wants **lng first**. The file is created once and never overwritten.

Not yet done: Building H, Villa La Fenetre, Villa Les Feuillantines and Mail Centre have no matching OpenStreetMap footprint and keep their PDF position. Pins (rooms, toilets, services) move with their building, so they are only as accurate as it is; indoor routes are still the generated hub-and-spoke graph.

## Floors
Each building with floor data is drawn as one slab per level (about 3.2 m each, alternating tint, thin gap). The floor buttons above the map cut the building away above the chosen floor and highlight it; conference-room and service pins are shown at their floor's height and only for the chosen floor. Floor ranges come from the PDF tables (`LEVELS` in `scripts/seed_unog.py`): A 0-8, B 0-3, C 0-4, E 0-6, S -1-4, H 0-2 (assumed), Tempus 0, Pregny Gate building 0-1 (assumed). The lowest level of each building is drawn at ground height, so real slopes are ignored.

## Replacing it with your QGIS map
Export your layers as GeoJSON (WGS84) with this schema and overwrite `public/data/campus-map.json`; no code change is needed.

| kind | geometry | properties |
|---|---|---|
| building | Polygon (one feature per part) | id (matches buildings.csv), name, part (0 for the main part, which gets the label), height (m), color (#rrggbb) |
| door, gate | Point | id, name, accessible (true/false), detail |
| poi | Point | poi = toilet-accessible, service, transport, taxi, smoking, landmark; name; detail; for services: floor, building, category, door |

Node coordinates in `content/nodes.csv` should come from the same map so the route line follows the buildings.

## Ideas
OpenStreetMap footways (see the IndoorNav `import_paths.py`) can give real outdoor paths; indoor floor plans can be drawn as extra polygons per floor with a level switcher.

## Making the map more realistic
Already included: ground from the PDF (park, built-up blocks, water, paths), building colours and light shading. Next steps, best first:
1. **swisstopo open data** (free, Switzerland): aerial photos (SWISSIMAGE) and 3D buildings with real roof shapes (swissBUILDINGS3D). Download the area around the Palais once and host the tiles yourself so the app makes no outside requests.
2. **OpenStreetMap data** (free, ODbL, credit "OpenStreetMap contributors"): roads, footpaths, trees, building heights. Convert an extract to a PMTiles file with Protomaps and host it with the app. Do not point the app at tile.openstreetmap.org in production: its usage policy forbids heavy use.
3. **Do not use Google Maps images or tiles**: their terms do not allow extracting or storing them.
4. Your QGIS work: export as in the schema above and replace `campus-map.json`.
