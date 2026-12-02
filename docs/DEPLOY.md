# Testing and deploying VIA UN

The app is static files (HTML, JS, JSON, images): no server code and no database. Anything that can serve files over HTTPS can host it. Routing uses `#/...`, so no server rewrite rules are needed.

## Before you put anything online
`public/data/via.json` and `campus-map.json` contain building information (public UNOG map and website, plus your Peace Gate mock-up). Ask UNOG security/ICT what may leave the UN network before using any outside host. Most of it is already public; the mock-up route may not be.

## 1. Testing now (from your laptop)
| Need | How |
|---|---|
| Try it yourself | `npm run dev` |
| Try the production build | `npm run build` then `npm run preview` (http://localhost:4173); the installed-app and offline behaviour only appear in this build |
| Phone on the same Wi-Fi | `npm run preview -- --host`, open `http://<laptop-IP>:4173` on the phone. Works for looking and clicking; installing as an app and offline mode need HTTPS |
| Phone or colleague anywhere, with HTTPS | a temporary tunnel: `cloudflared tunnel --url http://localhost:4173` (Cloudflare Tunnel, free) gives a random https address. Stop it when done. Anyone with the link can open it, so use only data you may share |

## 2. A shared test site (a few colleagues, real devices)
- **Inside the UN network (best):** an IIS test site on an internal server, see section 4. No data leaves the network, and your ICT team can restrict who sees it.
- **Outside, for non-sensitive demos:** Cloudflare Pages or Azure Static Web Apps (both have free tiers and HTTPS). Put sign-in in front (Cloudflare Access, or Entra ID on Azure) so only named people can open it. Avoid GitHub Pages for anything but the sample demo: it is public.

## 3. Production: what I recommend
1. **Host on-premises on IIS** (or nginx in Docker, see `Dockerfile`), on an internal address such as `via.<your-domain>`, with an internal-CA or UN certificate. PWA install and offline need HTTPS.
2. **Sign-in:** staff via your single sign-on (IIS Windows Authentication, or Entra ID through your reverse proxy / App Proxy). Guests: a separate guest address or time-limited pass from reception; the app itself never needs to know who the user is, so routes are not tied to a person.
3. **Privacy:** turn off IIS request logging or anonymise it (no IP, no query), no analytics. The app already keeps start, destination and preferences only on the device.
4. **Content updates:** edit CSVs, `npm run build`, copy `dist/`. Phones pick up the new `via.json` and app files on the next online visit (they are served with no-cache; `assets/` is cached for a year because file names change).
5. **Run a security review and an accessibility audit** (WCAG 2.2 AA, with users of screen readers and wheelchairs) before go-live.
6. Keep the "Unverified directions" notice until the routes are walked and `verified=yes`.

## 4. IIS step by step
1. Server: install IIS and the **URL Rewrite** module. Create a site (or an application under an existing site) pointing at a folder, bound to HTTPS with your certificate.
2. `npm ci && npm run build`. Copy everything inside `dist/` to that folder, and `deploy/iis/web.config` next to `index.html`.
3. In IIS Manager > Authentication: for staff turn off Anonymous and turn on Windows Authentication (or leave Anonymous on only for a protected guest site).
4. In IIS Manager > Logging: disable logging for the site, or choose fields without client IP and URI query.
5. Open the site in Chrome: install it (address bar icon), switch off Wi-Fi, reload to check offline mode. Check with the Chrome DevTools Lighthouse PWA audit.
6. If the app shows no content: open the browser DevTools Network tab and look for 404 on `data/via.json` (missing MIME type or file).
