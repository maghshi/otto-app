# OTTO app

Customer app, admin panel and backend for OTTO Specialty Coffee.

| Part | Where | What it is |
|---|---|---|
| Customer app | `web/src/app.html` → `/` | Menu, car pickup / delivery ordering, loyalty, Daily Pass, courses / events / OTTO Nights, OTTO Moment. Arabic and English. |
| Admin panel | same page, served at `/admin` | Live orders and bookings boards; banner, experiences, packages, menu prices and availability, pass / loyalty / delivery settings. Arabic. |
| Business rules | `shared/` | Pricing, loyalty, Daily Pass, seats. One implementation, used by the server and the app. |
| Backend | `functions/`, `firestore.rules`, `storage.rules` | Firebase: Auth, Firestore, Cloud Functions, Storage, Hosting. Payments through Moyasar. |
| Mobile | `mobile/` | Capacitor shell for iOS and Android (configuration only). |

Setup, from zero to a working test environment: **[SETUP.md](SETUP.md)**.

## What has been verified, and what has not

| Piece | State |
|---|---|
| Business rules (`shared/logic.js`) | Unit tested: `npm test` (10 tests). |
| App and admin screens and flows | End-to-end tested on the built-in demo backend: `tests/e2e_mock.py` (26 checks: sign-in, cash and card orders, pass, pause, bookings, OTTO Moment, admin boards, settings, image upload). |
| Cloud Functions (`functions/index.js`) | Type-checked against the Firebase SDK. **Not yet run** — not on the emulator and not on a real project. |
| Firebase client (`web/src/api.firebase.js`) | Type-checked and bundled. **Not yet run against Firebase.** |
| Security rules, indexes, deploy workflow | Written, **not yet deployed**. |
| Moyasar | Server-side verification written from Moyasar's docs. **No payment has been made**, test or live. |
| SMS notifications | Test mode only (messages go to the function log). No provider wired. |
| Mobile shell | Configuration only. Not built. |
| Rewaa POS | Not connected. Orders appear on the admin board; staff key them into Rewaa by hand. |

The first run against a real Firebase project will surface things that only show up there. Budget time for that.

## How the app chooses its backend

`web/firebase-config.js` filled in → the real Firebase backend. Still the example (`YOUR-…`) or `?mock` in the address → the demo
backend (`web/src/api.mock.js`), which keeps everything in the browser and uses the same business rules. The demo backend is what
the end-to-end test runs on. Demo sign-in code: `123456`. Demo admin: `admin@otto.test` / `otto-admin` (demo only — it does not exist in the real backend).

## Commands

```
npm test                 # business-rule unit tests
npm run check            # type-check functions and web client   (after: npm ci --prefix functions && npm ci --prefix web)
npm run build            # build web/dist
python3 -m http.server 8799 -d web/dist &   # then:
npm run e2e              # end-to-end test on the demo backend (needs Python + Playwright)
```

## Where things are decided

- Prices, discounts, loyalty, pass cup, delivery fee: `shared/logic.js` → `quote()`. The server recomputes every order; the app's numbers are a preview.
- Card orders: rewards used (free drink, points, pass cup) are held when the order is created; stamps and points are earned when the payment is confirmed. Unpaid card orders and bookings are released after 30 minutes (`expirePending`).
- A payment is accepted only after the server fetches it from Moyasar and the status, amount and currency match.
- Admin role: granted by `adminSync` to email-verified accounts listed in `OTTO_ADMIN_EMAILS`.
- The app cannot write to the database at all; see `firestore.rules`.

`scripts/port/` holds the one-off script that converted the original prototype. It is kept for reference; edit `web/src/app.html` directly.
