# The 3D campus map

The Map icon (top right of every screen) opens a 3D view of the grounds: extruded buildings, the current route, and layers for accessible toilets, food and shops, services, doors and gates, transport and smoking shelters. Tap a pin for details.

## Where the data comes from
`public/data/campus-map.json` was generated from the UNOG visitor map PDF (page 2 is vector, so shapes were read directly):

```
pip install pdfplumber
python scripts/extract_pdf_map.py Palais_des_Nations_Map_05092022_EN.pdf   # buildings, doors, gates, toilets, shelters, pins
python scripts/seed_unog.py                                                  # CSV content, pin names, door notes
npm run dev
```
Building heights are estimates (about 3 m per floor from the floor numbers in the PDF). There is no indoor geometry yet: floors, rooms and corridors appear in the steps, not on the map.

## Georeferencing is an estimate
The PDF has no coordinates. `content/map/calibration.json` places it using the Palais coordinate from Wikipedia, a scale from UNOG's statement that the buildings are 850 m long, and a rotation of 50 degrees (the buildings run SW to NE). Expect errors of tens of metres. To calibrate:
1. Pick two points you can read on a real map (e.g. the centres of Building A and Building H).
2. Compare with where the app puts them and adjust `anchor_lnglat`, `metres_per_pt` and `bearing_of_page_right_deg`.
3. Re-run both scripts.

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
