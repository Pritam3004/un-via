# VIA UN: Virtual Indoor Assistance

A responsive, installable web app (PWA) that gives clear step-by-step, illustrated directions to a room, like an interactive PDF. Pick a start and a destination, choose a standard or accessible route, then follow the steps (Back / Next / Map / Exit). Works on phones, tablets and desktops. No accounts, no tracking, no location access, no third-party services, zero runtime dependencies.

## Run
```
npm ci
npm run content      # content/*.csv -> public/data/via.json (dev and build do this for you)
npm run validate     # checks the data
npm run typecheck
npm run dev          # http://localhost:5173
npm run build        # outputs dist/
```
Phone testing: `npm run dev -- --host` (service worker and install need HTTPS or localhost).

## Screens (from Visual_ideas.pptx)
Home (start and destination cards, route type, Start, preferences) | User preferences (standard/accessible route, right-/left-hand layout, small/medium/large text) | Select start / destination (searchable) | Route steps "n / N" with illustration, Back, Next, Map, Exit | Map = route overview with jump-to-step | You have arrived (Confirm, Start new, Back).
Confirm makes the destination your new starting point; Start new clears both.

## 3D map and real campus data
The Map icon opens a 3D map of the Palais des Nations grounds (MapLibre, no internet tiles) with toilets, food, services, doors, transport and smoking layers. It and the content were generated from the UNOG PDF map and the ungeneva.org directions page: see `docs/MAP.md` and `content/SOURCES.md` (what is verified and what is assumed). Routes with `verified=no` edges show an "Unverified directions" notice.

## Data and routing
Buildings, floors, rooms, nodes and edges are authored in `content/*.csv` (see `docs/DATA.md`). A routing engine (`src/engine.ts`, Dijkstra) finds the fastest route for the chosen preference: standard may use stairs, accessible never does and says so when no accessible route exists. The Peace Gate to S.146 standard steps come from your mock-up; the lift, its steps and everything marked (demo) are invented to show the accessible route working. Replace them.

## Privacy and security
- Everything runs in the browser. Start, destination and route never leave the device, so a server cannot log who went where. Preferences are stored on the device only (localStorage).
- No analytics, cookies, external fonts, scripts or images. Strict CSP (meta tag in builds, headers in `nginx.conf`); `nginx.conf` disables access logs.
- Only the static files need protecting: host on-prem behind SSO (oauth2-proxy with Entra ID or Keycloak; uncomment `auth_request` in `nginx.conf`). Guests get a time-limited guest account or pass without a name.
- Offline cache: after the first visit the app and routes are stored on the device. Content updates are picked up when online (network first). Cached routes cannot be revoked remotely; treat route content as non-secret, or do not publish sensitive entrances.
- Use `npm ci`, commit `package-lock.json`, run `npm audit` (the CI workflow does). Get a security review before go-live.
- Branding: white background, UN blue (#009EDB) header, Roboto. Add the official emblem as `public/brand/un-emblem.svg` (see `public/brand/README.txt`), then run `npm run icons` (needs `pip install cairosvg`) to build the installed-app icon from it. Check colours and emblem use against the official UN brand guidelines.

## Testing and deployment
See `docs/DEPLOY.md` (testing options, production recommendation, IIS steps with `deploy/iis/web.config`).

## Deploy (summary)
1. On-prem: `docker build -t via-un . && docker run -p 8080:8080 via-un` behind your TLS proxy with SSO. Recommended.
2. Internal static host: copy `dist/` (IIS, nginx, SharePoint-adjacent web server).
3. GitHub Pages: demo with sample data only (`.github/workflows/pages.yml`; set the repo's Pages source to GitHub Actions).

## Roadmap ideas
Six UN languages (`src/strings.ts` plus per-language step text), photos per step, spoken steps (Web Speech), maps per route, QR deep links on signage, optional link to the IndoorNav 3D map for the Map button, content editor UI.
