# NagarSetu Backend — BrainForge Team 7

Node.js + Express API with Socket.IO realtime. **PostgreSQL (Supabase) is the primary
database, mirrored to a local SQLite file** — the server keeps working offline and
replays queued writes when PostgreSQL returns.

Implements the backend + database parts of the build spec
(`BrainForge-Team7-Build-Spec-For-Team-And-AI (1).pdf`). Frontend (React) is a
separate part and is **not** in this folder.

## URLs (local + live)

| | Local | Live (Vercel) |
|---|---|---|
| API root | http://localhost:4000/ | https://backend-xi-tan.vercel.app/ |
| API base | http://localhost:4000/api | https://backend-xi-tan.vercel.app/api |
| Swagger docs | http://localhost:4000/api-docs | https://backend-xi-tan.vercel.app/api-docs/ |
| Health | http://localhost:4000/api/health | https://backend-xi-tan.vercel.app/api/health |
| Frontend | http://localhost:5173 | https://frontend-virid-ten-b0rfop29hl.vercel.app |

- **Local:** run backend on your PC (`npm run dev`), frontend uses `http://localhost:4000/api` by default.
- **Live:** Vercel backend uses Supabase Postgres (`DB_MODE=postgres`); Vercel frontend uses `VITE_API_URL=https://backend-xi-tan.vercel.app/api`.
- `frontend/src/lib/api.js` auto-selects `http://localhost:4000/api` on localhost and `https://backend-xi-tan.vercel.app/api` elsewhere, or `VITE_API_URL` if set.

## Quick start (Windows PowerShell)

```powershell
cd "D:\Brainforge demo\backend"
npm install        # first time only
# .env already exists locally. Fresh clone: Copy-Item .env.example .env, then fill DATABASE_URL + JWT_SECRET
npm run seed               # demo accounts + simulated issues (both DBs; safe to re-run)
npm run seed:chittagong    # full Chattogram geo hierarchy: division > district > upazila > union + post offices
npm run dev                # http://localhost:4000
```

Then check:

- API root: http://localhost:4000/
- Health / DB mode: http://localhost:4000/api/health
- Swagger docs: http://localhost:4000/api-docs

### Offline / SQLite-only mode

```powershell
$env:DB_MODE='sqlite'; npm run seed; npm run dev
```

`DB_MODE=auto` (default): PostgreSQL if reachable, else SQLite. Every write is
mirrored to the other database; writes that can't reach the mirror are queued in
the `outbox` table and replayed on startup, every 30 s, via
`POST /api/admin/outbox/replay`, or `npm run db:replay-outbox`.

## Demo accounts (password `123`)

| Email | Role |
|---|---|
| `admin@gmail.com` | admin |
| `citizen@nagarsetu.demo`, `rahim@nagarsetu.demo` | citizen |
| `waste@` `roads@` `water@` `lights@` `parks@` `nagarsetu.demo` | department teams |

## API docs & Postman

- **Swagger UI:** http://localhost:4000/api-docs - OpenAPI JSON at `/api-docs/openapi.json` (111 operations / 84 paths). Regenerate with `npm run generate:openapi`.
- **Postman:** import both files from `postman/`:
  - `NagarSetu.postman_collection.json` - 115 requests covering the current API
  - `NagarSetu.postman_environment.json` - `base_url` + token/id variables (no secrets)

Run order in Postman: server + seeds -> three **Login** requests (tokens auto-save) -> **Categories/Departments** (ids auto-save) -> **Create issue** (`issue_id` auto-saves) -> **Workflow** folder (verify -> assign -> start -> resolve with photo) -> **Confirm**.
Regenerate after API changes: `node postman/generate-collection.mjs` then `npm run generate:openapi`.

## API summary

- `POST /api/auth/register|login|refresh|logout|change-password|forgot-password|reset-password`, `GET /api/auth/me`, simulated OTP (`/otp/request|verify`). OTP is **SIMULATED** for the hackathon (no real SMS/email; non-production may return `dev_code`).
- Users (admin-managed): `POST|GET /api/users`, `GET /api/users/leaderboard|badges`, `GET|PATCH|DELETE /api/users/:id` (DELETE = deactivate `is_active=false`, never hard-delete users with reports).
- Meta: `GET|POST|PATCH|DELETE /api/categories|departments|wards` (admin CRUD; department delete blocked when assigned issues exist), `POST /api/feedback`.
- Geo lookup: `GET /api/geo/search`, `GET /api/geo/reverse`
- **Geo hierarchy:** `GET /api/geo/divisions|districts|upazilas|unions|post-offices|tree`
- Issues: `POST /api/issues` (multipart; photo -> ~10-20 KB WebP via sharp; duplicate -> `409` with candidates unless `force=true`), `POST /api/issues/check-duplicate`, `GET /api/issues` (filters/bbox/`sort=priority|support`), `GET|PATCH|DELETE /api/issues/:id` (DELETE = admin soft-hide: `is_hidden`, history/audit preserved, hidden from public lists/map/detail). Detail includes timeline, comments, photos, community verification, nearby, priority explainer.
- Workflow: `verify | assign | start | resolve | confirm | reopen | status`, `after-photo`, `support` (POST/DELETE), `follow`, `directions` (OSRM)
- Comments: list/add, `PATCH|DELETE /api/issues/comments/:commentId` (owner can edit/delete own; admin can hide/edit/delete), admin hide endpoint kept for moderation.
- Notifications: list, unread count, mark read/all, area subscriptions
- Admin: `dashboard | queue | red-zones | hotspots | scoreboard | recurring | audit-logs | flags | db-status`, `simulate-day` demo burst, `outbox/replay`, announcements, emergency alerts, maintenance schedules, QR locations (`GET /api/admin/qr/:code`), trips, settings. Announcements/maintenance/QR locations/trips support `POST|GET|PATCH|DELETE` (department may update own maintenance/trips).
- Stats aliases: `/api/stats/dashboard|scoreboard|red-zones|hotspots|recurring`
- Health: `GET /api/health` reports `activeDatabase`, `fallbackMode`, circuit-breaker state, and `pendingOutbox` count.

Access rules: guests see approximate pins (~100 m) and no reporter ids; department
users only see their department's work; only the reporter can confirm/reopen;
resolving requires an after-photo.

## Database

| | |
|---|---|
| Primary | PostgreSQL on Supabase (pooler `aws-1-eu-west-1.pooler.supabase.com:6543`), schema **`nagarsetu`** (separate from EduPilot) |
| Local mirror | `backend/data/nagarsetu.sqlite` — a seeded snapshot is committed to git; running the server modifies it (commit only when you want a fresh snapshot) |
| Schema | `src/db/schema.sql` — 45 tables, portable types (`TEXT`/`REAL`/`INTEGER`) so identical DDL + statement mirroring work on both DBs; UUID keys generated in app code |

- Team schema (`Untitled.sql`) is preserved at `src/db/team-postgres-schema.sql` and merged
  into `schema.sql`. Spec-relevant tables have full APIs; far-future tables (sensors,
  vehicles, budgets, …) are migrated to both DBs and reserved for later features.
- Adaptations: `phone_or_email` → separate unique `email`/`phone`; priority stored as
  `score_*` columns + `priority_breakdown` JSON; `outbox` stores replayable statement + params.
- **Never commit `.env`** — it holds `DATABASE_URL` and `JWT_SECRET` (see `.env.example`).
  Rotate the DB password if it was shared outside the team.

### Environment variables

| Variable | Default | Meaning |
|---|---|---|
| `PORT` | `4000` | API port |
| `DATABASE_URL` | — | Supabase pooler connection string (secret) |
| `DB_SCHEMA` | `nagarsetu` | PostgreSQL schema |
| `DB_MODE` | `auto` | `auto` \| `postgres` \| `sqlite` |
| `SQLITE_PATH` | `./data/nagarsetu.sqlite` | Local SQLite file |
| `JWT_SECRET` / `JWT_EXPIRES_IN` | dev fallback / `7d` | Auth tokens |
| `CORS_ORIGIN` | `http://localhost:5173` | Frontend origin(s), comma-separated |

## Chattogram geo seed (full map hierarchy)

`npm run seed:chittagong` rebuilds `geo_locations` in both databases (1,403 nodes)
from `src/db/chittagong-geo-source.json` (filtered from
[nuhil/bangladesh-geocode](https://github.com/nuhil/bangladesh-geocode)):

**Division (1) → District (11) → Upazila (104) → Union (950)**, plus **Thana (1,
Chattogram city corporation) → Post Office (336 with postcodes)**. Nodes carry Bangla
names and dataset coordinates; `boundary_geojson` is reserved for official polygons.

## Architecture (spec layers)

```
backend/
  postman/        Postman collection + environment (+ generator script)
  src/
    server.js     entrypoint (DB init, Socket.IO, outbox replay timer)
    app.js        Express app, /api-docs, health, route mounts
    routes/       HTTP handlers only
    services/     priority, duplicate check, routing, SLA, red zones, workflow,
                  notifications, analytics, photo WebP, category suggestion
    repositories/ ONLY layer with SQL (users, issues, engagement, meta, extras, geoLocations)
    integrations/ Nominatim geocode/search, ward lookup, OSRM directions (all timeout-wrapped)
    realtime/     Socket.IO rooms: public, role:admin, dept:<id>, user:<id>, issue:<id>
    middleware/   JWT auth + roles, zod validation, photo upload, rate limits, errors
    config/       env + dual-DB adapter (PostgreSQL primary / SQLite mirror / outbox)
    db/           schema.sql, team-postgres-schema.sql, chittagong-geo-source.json
    docs/         openapi.json (generated) + generator
    scripts/      seed, seedChittagong, smoke, checkDb, replayOutbox
  tests/          node:test unit tests
  data/           local SQLite mirror (nagarsetu.sqlite)
  uploads/        converted WebP photos (runtime files git-ignored)
```

Events: `issue:created`, `issue:updated`, `notification:new` (per-user room), `redzone:updated`.

## Scripts

```powershell
npm run dev                 # watch-mode server
npm start                   # production server
npm run seed                # demo users/categories/issues (both DBs, idempotent)
npm run seed:chittagong     # full Chattogram geo hierarchy (both DBs)
npm test                    # unit tests
npm run smoke               # end-to-end flow vs spawned server (needs seed first)
npm run db:replay-outbox    # replay queued cross-DB writes now
node src/scripts/checkDb.js # print DB mode + table counts
```

## Verified

- `npm test` — 9/9 unit tests (priority, haversine/similarity, ward polygon, zones, SLA, Bangla keywords).
- `npm run seed` — 8 users, 5 categories/departments, 12 simulated issues in PostgreSQL **and** SQLite.
- `npm run seed:chittagong` — 1 division, 11 districts, 104 upazilas, 950 unions, 336 post offices in both DBs; geo APIs verified live.
- `npm run smoke` — create → duplicate 409 → support → verify → assign → start → resolve
  (after-photo) → citizen confirm → timeline/dashboard/queue/notifications/guest view,
  in PostgreSQL-primary **and** SQLite-only modes.
- Outbox replay verified SQLite → PostgreSQL. Postman/OpenAPI coverage: 85/85 routes.
