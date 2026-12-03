# Technology stack

| Layer | Technology | Notes |
|---|---|---|
| Language | TypeScript 5.6 (strict), TSX | compiled by Vite; React 18 for the UI |
| Build and dev server | Vite 5.4 | `npm run dev`, `npm run build` -> `dist/` |
| UI | React 18 function components in TSX (`src/views.tsx`, `src/map3d.tsx`), small hooks over `useSyncExternalStore` for preferences (`src/store.ts`) and the hash router (`src/router.ts`); CSS with custom properties, inline SVG icons | the 3D map is code-split and loaded only when opened; MapLibre markers and popups render React content through portals |
| App type | PWA: web manifest + hand-written service worker (`public/sw.js`) | installable, works offline after the first visit |
| Routing in the browser | hash routes (`#/step/2`) | needs no server rewrite rules |
| 3D map | MapLibre GL JS 4.7.1 (BSD licence) | extruded buildings, no map tiles from the internet |
| Map data | GeoJSON built from the UNOG PDF map (vector shapes read with pdfplumber) and OpenStreetMap outlines | `public/data/campus-map.json` |
| Content (buildings, floors, rooms, nodes, edges) | CSV files in `content/`, built to `public/data/via.json` by `scripts/build-content.mjs` | editable in Excel |
| Route engine | own Dijkstra with a binary heap (`src/engine.ts`), profiles standard and accessible | runs on the device; nothing is sent to a server |
| Data tools | Node.js scripts (build, validate) and Python 3 scripts (PDF extraction, seeding, icons: pdfplumber, optional cairosvg) | developer-time only |
| Accessibility | semantic HTML, ARIA labels and live regions, focus management, text size and left/right-hand layout, WCAG 2.2 AA oriented colours | to be audited |
| Security | CSP (meta tag in builds and in `nginx.conf` / `deploy/iis/web.config`), no cookies, no analytics, preferences in localStorage only | login is done by the host (SSO) |
| Hosting | static files: IIS, nginx (Docker), or any static host; GitHub Actions workflow for a public demo | see `docs/DEPLOY.md` |
| Licences | all runtime and build tools are open source (MapLibre BSD-3, Vite MIT, TypeScript Apache-2.0); map data (c) OpenStreetMap contributors (ODbL) | |
