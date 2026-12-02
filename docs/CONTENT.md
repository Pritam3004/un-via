# Writing routes (no coding needed)

All content is in `public/data/via.json`. Edit it, run `npm run validate`, then `npm run dev` to preview.

## Places
```json
{ "id": "peace-gate", "name": "Peace Gate", "start": true }
{ "id": "s146", "name": "Room S.146", "note": "Building S, level 1", "dest": true }
```
`start: true` makes it appear in "Select starting point", `dest: true` in "Select destination". A place can be both. `id` is lower-case letters, digits and dashes and never changes (QR codes use it).

## Routes
One route per start, destination and profile (`standard` or `accessible`):
```json
{ "from": "peace-gate", "to": "s146", "profile": "accessible",
  "steps": [ { "title": "Take the lift", "icon": "lift", "text": ["The lift is on your right.", "Press level 1."] } ] }
```
Each step: `title` (short command), `text` (1 to 3 short sentences, one per list item), then either `icon` or a photo: `"image": "media/s146-door.jpg", "alt": "Grey door with a blue sign S.146"`.
Icons: turnstile, straight, left, right, turn-left, turn-right, cross, door, stairs-up, stairs-down, lift, arrive.
Optional route overview picture: `"map": "media/route-map.png", "mapAlt": "..."` (files go in `public/media/`).

## Style rules
- One action per step; start with a verb. Say left and right from the user's point of view, and name a landmark.
- Name levels exactly as signed in the building.
- Never reuse a standard route as an accessible one. The app will not do it for you: if no accessible route exists the user is told so and sent to reception.
- Accessible routes must use no stairs and no steps. The validator rejects stairs icons and warns on the words "stairs" and "steps". Walk each accessible route with a wheelchair user before publishing, and note door widths and lift access in the text.
- Photos need alt text. Do not photograph people. Check security policy before photographing entrances.

## QR codes
A QR code with the address `https://YOUR-HOST/#/from/peace-gate` opens the app with that starting point selected. `#/go/peace-gate/s146` opens the route straight away (e.g. on a meeting invitation).
