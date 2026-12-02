# Adding buildings, floors, rooms and routes

All data lives in `content/*.csv`. Edit them in Excel, LibreOffice or VSCode (save as CSV UTF-8). `npm run dev` and `npm run build` turn them into `public/data/via.json` and check them. Lines starting with `#` are ignored. Use `|` to separate several values in one cell (aliases, sentences).

## How the data fits together
```
buildings 1 --- n floors 1 --- n nodes (points where you can stand: doors, junctions, stairs, lifts, entrances)
                                  |  ^ rooms attach to one node (their door)
                                  v  | edges = the walkable links between two nodes, WITH the instruction to follow them
```
You write the corridors **once** as nodes and edges. The app then finds a route between any two rooms by itself, so you never write one route per pair of rooms.

## 1. buildings.csv
| column | meaning |
|---|---|
| id | short unique code, no spaces (`S`, `palais`) |
| name | shown to users ("Building S") |
| short_name, address, opening_hours, notes | optional metadata |

## 2. floors.csv
| column | meaning |
|---|---|
| id | unique (`S-1`) |
| building | building id |
| level | number used for ordering (-1, 0, 1, 2) |
| label | shown to users ("Level 1", "Entrance level") use the labels printed on the signs |
| plan_image | optional floor plan file in `public/`, for example `media/S-1.png` |

## 3. nodes.csv
`id, building, floor, type, name, lng, lat`. `lng`/`lat` (WGS84 degrees) place the node on the 3D map and let the app measure distances for you. Types: `door`, `junction`, `entrance`, `stairs`, `lift`, `ramp`, `outdoor`. Put a node at every room door, every corridor turn, the foot and top of each stairs, every lift stop and every entrance. One lift = one node per floor.

## 4. rooms.csv
| column | meaning |
|---|---|
| id | unique, never changes (QR codes use it) |
| building, floor | ids from the files above |
| number | room number as signed ("S.146") |
| name | shown to users |
| type | meeting room, office, toilet, restaurant, entrance, ... |
| capacity | optional seats |
| accessible | `yes` if the room itself is step-free and usable by wheelchair users |
| aliases | other search words, separated by `|` |
| node | the node at its door |
| start / dest | `yes` to offer it as a starting point / destination |
| notes | optional |

## 5. edges.csv (the walkable links, and what to tell people)
| column | meaning |
|---|---|
| from, to | node ids. An edge works in **one direction** (so "turn left" can differ on the way back). Set `both` to `yes` to reuse it for the way back |
| distance_m | length in metres. **Leave blank** to let the builder measure it from the two nodes' lng/lat (straight line x 1.3) |
| kind | `walk`, `door`, `cross` (road crossing), `ramp`, `stairs`, `lift` |
| accessible | `yes` only if a wheelchair user can use it with no steps. `stairs` can never be accessible |
| title, text | the instruction. Leave `title` empty for a connector that needs no instruction (its distance is added to the next step) |
| icon | turnstile, straight, left, right, turn-left, turn-right, cross, door, stairs-up, stairs-down, lift, arrive |
| image, alt | optional photo in `public/media/` and its alt text (required with an image) |
| verified | `yes` only when someone has walked the edge and checked the text, accessibility and distance. Anything `no` makes the app show an "Unverified directions" notice |
| source | where the text came from (a URL, a document, a person) |

## How the route engine decides
`src/engine.ts` runs Dijkstra on the edges and minimises estimated walking time: distance at 1.2 m/s, stairs counted double, plus 40 s for a lift. **Standard** may use anything. **Accessible** ignores every edge that is not marked accessible and every stairs edge, and returns "no route" rather than ever falling back to stairs. Change the numbers, or add a profile (for example "avoid outdoors"), in the `ROUTING` block at the top of that file.

## The easiest way to add a lot of data
1. **A new room:** one row in `rooms.csv` pointing at an existing node, plus the edge that leads to it. Copy a similar room's row.
2. **A new corridor or door:** add its nodes (with lng/lat), then edges in both directions with the instruction text.
3. **Starting over for another site:** run `scripts/extract_pdf_map.py` on a visitor map PDF and `scripts/seed_unog.py` as a template for generating the CSV files (see `docs/MAP.md`).

## Checking your work
`npm run validate` fails on broken links (unknown ids, missing images, stairs marked accessible) and warns about missing routes: for every start and destination pair it reports when no standard or no accessible route exists, which is how you find gaps. Walk every accessible route with a wheelchair user before publishing.

## Big campus tips
- Work building by building: floors, nodes, edges, then rooms. Keep ids readable: `S-1-corr-3`, `S-lift-0`.
- A room list from facilities (Excel) can be pasted into `rooms.csv` columns directly.
- Add a node for every place a route may turn or an instruction changes. More nodes = better step-by-step text.
- Make every link two-way sooner or later, or users can only travel one way.
- The IndoorNav project's nodes and edges can later be exported into these files so both apps share one map.

## QR codes
`https://YOUR-HOST/#/from/peace-gate` opens the app with that starting point set; `https://YOUR-HOST/#/go/peace-gate/s146` opens the route straight away.
