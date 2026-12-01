# Warehouse Management System: UI

React + TypeScript (Vite, Tailwind, TanStack Query, Recharts) frontend for a 5x5 warehouse
(A1 = transfer point, 24 storage cells). Talks to the Django REST API.

- **API repository:** https://github.com/Arghyann/wns-api (setup in its `README.md`)
- **UI repository:** https://github.com/Arghyann/wns-web
- **Hosted UI:** https://wms-ui.aryanmane2016.workers.dev · **Hosted API:** https://s6.aryanmane.xyz · **Login:** https://wms-ui.aryanmane2016.workers.dev/login
- Docs: [DESIGN.md](DESIGN.md) · [AI_USAGE.md](AI_USAGE.md)

Hosted demo accounts (passwords are given only in the submission form): `demo_admin`, `demo_auditor`, `demo_technician`.
If the API is on a free tier or a small VM it may be slow on the first request after idle.

## Overview
Full-stack Warehouse Management System for a single 5×5 automated shuttle floor (`A1` transfer point + 24 storage locations `A–E` × `1–5`):
- **Live warehouse map:** Responsive desktop/mobile grid showing free (green), occupied (red), and `A1` transfer states with text indicators, pallet detail drawer, and 4-second polling for cross-session updates.
- **Load & unload workflows:** Validated pallet entry (`pallet_number`, `barcode`, item, quantity, destination) and one-click unload via `A1`, backed by atomic database transactions (`select_for_update` + partial unique constraints) so concurrent conflicts return clean `409` errors.
- **Role-based views:** Backend- and UI-enforced access for **Admin** (full access + user creation, role updates, password resets, and access revocation), **Auditor** (read-only map, 7-day occupancy chart, stored-pallet table, and recent operations), and **Technician** (load/unload and shuttle view).
- **Shuttle status & deployment:** Database-backed shuttle telemetry (`SHUTTLE-01`), React SPA deployed on Cloudflare Workers (`wrangler.jsonc`), and Django REST API deployed via GitHub Actions over Cloudflare Tunnel.

## Deployment & verification
- **Hosted architecture:** The UI builds with Vite (`API_BASE_URL=https://s6.aryanmane.xyz`) and is served from Cloudflare Workers (`wrangler.jsonc`). The API runs under Gunicorn + systemd (`deploy/wms-api.service`) on a Debian VM with persistent disk SQLite (`/srv/wms-data/db.sqlite3`) and is exposed over HTTPS via Cloudflare Tunnel.
- **CI/CD & repository setup:** Developed in a monorepo (`deploy-api.yml` for automated Django tests + rsync/SSH deploy over Cloudflare Tunnel; Cloudflare Workers Git build for the UI), then split cleanly at the root of `wns-api` and `wns-web` with commit history preserved.
- **Verification steps performed:**
  1. Ran the API suite (`python manage.py test`) — 14/14 tests passed.
  2. Verified TypeScript + production bundle (`npm run build`) and ran all 11 Playwright E2E tests against a freshly migrated and `seed_demo`-populated SQLite DB — 11/11 passed.
  3. Smoke-tested the live hosted API (`https://s6.aryanmane.xyz`) and live hosted UI (`https://wms-ui.aryanmane2016.workers.dev/login`) in headless Chromium: login for all three roles, CORS, role restrictions (`403`/`401`), load/unload round-trips, and dashboard charts/counts.
  4. Updated the map cell and legend styling so free cells render green and occupied cells render red alongside text labels, then re-ran `npm run build` and all 11 Playwright tests before pushing.

## Runtimes
Node.js 20+ (developed on 26). Python 3.12+ for the API (developed on 3.14).

## Run locally
```bash
# 1. API (in the API repo)
python -m venv .venv && source .venv/bin/activate && pip install -r requirements.txt
export SQLITE_PATH=./db.sqlite3 CORS_ALLOWED_ORIGINS=http://127.0.0.1:5173
export EVAL_ADMIN_PASSWORD=... EVAL_AUDITOR_PASSWORD=... EVAL_TECHNICIAN_PASSWORD=...   # your own disposable values
python manage.py migrate --noinput && python manage.py seed_demo
python manage.py runserver 127.0.0.1:8000 --noreload

# 2. UI (this repo)
npm install
API_BASE_URL=http://127.0.0.1:8000 npm start          # http://127.0.0.1:5173
```

## Environment variables
| Variable | Used by | Meaning |
|---|---|---|
| `API_BASE_URL` / `VITE_API_BASE_URL` / `REACT_APP_API_BASE_URL` | build/dev server | API origin baked into the bundle (first one set wins; default `http://127.0.0.1:8000`). |
| `HOST`, `PORT` | `npm start` | Dev server bind address/port (defaults `127.0.0.1`, `5173`). |
| `UI_BASE_URL` / `BASE_URL` | Playwright | URL of the running UI. |
| `API_BASE_URL` | Playwright | API used for test data setup and API-level assertions. |
| `EVAL_{ADMIN,AUDITOR,TECHNICIAN}_{USERNAME,PASSWORD}` | Playwright | Credentials of the seeded demo accounts. Passwords are required; usernames default to `demo_*`. |
| `PLAYWRIGHT_JSON_OUTPUT_FILE` | Playwright | Where the full JSON report is written (default `report.json`). |

See `.env.example` (placeholders only).

## Tests
Playwright end-to-end tests run against a **running** UI and API (no `webServer` is started).
```bash
npx playwright install chromium     # once
export UI_BASE_URL=http://127.0.0.1:5173 API_BASE_URL=http://127.0.0.1:8000
export EVAL_ADMIN_PASSWORD=... EVAL_AUDITOR_PASSWORD=... EVAL_TECHNICIAN_PASSWORD=...
PLAYWRIGHT_JSON_OUTPUT_FILE=report.json npm test
```
**Recorded result** (local, Chromium, fresh SQLite DB seeded with `seed_demo`, run twice back to back):
11 passed, 0 failed, 0 skipped (~50 s each run). Tests run serially because they share one 24-cell warehouse,
use unique pallet data per run, and unload what they load.

Coverage: technician load → map/count/detail → unload; conflict when another session takes the cell while the
dialog is open; duplicate-barcode field error; API validation (A1, off-grid, quantity ≤ 0); auditor is read-only and
sees the 7-day dashboard; technician blocked from dashboard/users in UI and API; auditor token and anonymous requests
rejected by the API; bad-login message; shuttle page for all roles; admin creates a user who logs in and whose access
is then revoked; a change in one session appears in another within 5 s.

Not covered by Playwright: mobile viewport assertions (checked manually via screenshot), password-reset UI, role-change UI.
Last-admin/self-demotion protection is covered by the API's Django tests.

## Known limitations
- Updates use 4-second polling, not websockets.
- Tokens do not expire (they are revoked on logout, deactivation and password reset).
- The shuttle is a stored record; status and battery are not editable in the UI.
- Past days of the occupancy chart are synthetic seed data (see DESIGN.md).
- No pagination on the pallet list (capped at 500 rows by the API).
