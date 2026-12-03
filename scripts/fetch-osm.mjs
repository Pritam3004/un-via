// Downloads the real outdoor map of the campus from OpenStreetMap (c) OpenStreetMap contributors, ODbL.
// Output: content/map/osm-raw.json  (buildings, footpaths, roads, entrances, gates, toilets, parks, water)
// Run:  node scripts/fetch-osm.mjs   then   python scripts/refine-to-osm.py
import { writeFileSync } from 'node:fs';

const BBOX = '46.2205,6.1330,46.2330,6.1500'; // south, west, north, east: Palais des Nations and surroundings
const query = `[out:json][timeout:90];(
  way["building"](${BBOX});
  way["highway"](${BBOX});
  node["entrance"](${BBOX});
  node["barrier"~"gate|entrance|lift_gate"](${BBOX});
  node["amenity"="toilets"](${BBOX});
  way["leisure"~"park|garden|pitch"](${BBOX});
  way["landuse"~"grass|meadow|forest|village_green|recreation_ground"](${BBOX});
  way["natural"~"water|wood|scrub|grassland"](${BBOX});
  way["waterway"="riverbank"](${BBOX});
);out tags geom;`;

const res = await fetch('https://overpass-api.de/api/interpreter', {
  method: 'POST',
  headers: { 'User-Agent': 'via-un-campus-map/1.0', Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded' },
  body: 'data=' + encodeURIComponent(query),
});
if (!res.ok) throw new Error('Overpass ' + res.status);
const json = await res.json();
writeFileSync(new URL('../content/map/osm-raw.json', import.meta.url), JSON.stringify({ osm3s: json.osm3s, elements: json.elements }));
console.log(json.elements.length, 'elements saved to content/map/osm-raw.json');
