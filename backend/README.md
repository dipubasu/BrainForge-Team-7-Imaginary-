# NagarSetu Backend — BrainForge Team 7

Node.js + Express API, Socket.IO realtime, PostgreSQL (Supabase, primary) mirrored to SQLite.
Implements the backend + database parts of `BrainForge-Team7-Build-Spec-For-Team-And-AI (1).pdf`.
Frontend (React) is a separate part and is **not** in this folder.

## Quick start

```bash
cd backend
cp .env.example .env        # fill DATABASE_URL (Supabase pooler), JWT_SECRET
npm install
npm run seed                # schema to both DBs + demo accounts/issues (idempotent)
npm run dev                 # http://localhost:4000  (GET /api/health)
npm test                    # unit tests (priority, geo, zones, suggestions)
npm run smoke               # end-to-end flow against a spawned server
```

### Demo accounts (seeded in both databases, password `Demo@1234`)

| Email | Role |
|---|---|
| `admin@nagarsetu.demo` | admin |
| `citizen@nagarsetu.demo`, `rahim@nagarsetu.demo` | citizen |
| `waste@` `roads@` `water@` `lights@` `parks@` `nagarsetu.demo` | department teams |

### SQLite-only mode (PostgreSQL outage / offline demo)

```bash
DB_MODE=sqlite SQLITE_PATH=./data/nagarsetu.sqlite npm run seed
DB_MODE=sqlite npm run dev
```

`DB_MODE=auto` (default): PostgreSQL if `DATABASE_URL` is reachable, else SQLite.
Every write is mirrored to the other database; writes that cannot reach the mirror
are queued in the `outbox` table and replayed automatically on recovery
(on startup, every 30 s, `POST /api/admin/outbox/replay`, or `npm run db:replay-outbox`).

## Architecture (spec layers)

```
src/
  routes/        HTTP handlers only (auth, issues, admin, notifications, users, meta)
  services/      business logic: priority, duplicate check, routing suggestion,
                 SLA, red zones/hotspots, workflow, notifications, analytics, photo
  repositories/  ONLY layer with SQL (users, issues, engagement, meta, extras)
  integrations/  Nominatim reverse-geocode/search, ward point-in-polygon, OSRM directions
                 — all wrapped with timeouts; failures never block reporting
  realtime/      Socket.IO rooms: public, role:admin, dept:<id>, user:<id>, issue:<id>
  middleware/    JWT auth + role checks, zod validation, multer photo upload, rate limits
  config/        env + dual-database adapter (PostgreSQL primary / SQLite mirror / outbox)
  db/            schema.sql (portable, runs on both DBs), team-postgres-schema.sql (original team DDL)
```

Events: `issue:created`, `issue:updated`, `notification:new` (per-user room), `redzone:updated`.

## API summary

- `POST /api/auth/register|login` — citizen signup/login (`phone_or_email` + password); `GET /api/auth/me`
- `POST /api/auth/otp/request|verify` — simulated OTP flow (demo only)
- `POST|GET /api/users` (admin creates admin/department accounts), `GET /api/users/leaderboard`
- `GET /api/categories|departments|wards`, `GET /api/geo/search`, `GET /api/geo/reverse`
- `POST /api/issues` (multipart: photo auto-converted to ~10–20 KB WebP via sharp),
  duplicate → `409` with candidates unless `force=true`; `POST /api/issues/check-duplicate`
- `GET /api/issues` (+ filters, bbox, `sort=priority|support`), `GET /api/issues/:id`
  (timeline, comments, photos, community verification, nearby, priority explainer)
- Workflow: `POST /:id/verify|assign|start|resolve|confirm|reopen|status`, `POST /:id/after-photo`,
  `POST /:id/support`, `POST /:id/follow`, `GET /:id/directions` (OSRM)
- Comments, community verification (`/:id/community-verification`), flags (`/:id/flag`)
- `GET /api/admin/dashboard|queue|red-zones|hotspots|scoreboard|recurring|audit-logs|db-status`
- `POST /api/admin/simulate-day` (labelled demo burst), announcements, emergency alerts,
  maintenance schedules, QR locations (`GET /api/admin/qr/:code`), trips, settings
- `GET /api/notifications`, `PATCH /:id/read`, area subscriptions
- `GET /api/stats/scoreboard|red-zones|hotspots` (public ranking/map data)

Guests see approximate pins (~100 m) and no reporter ids; department users only see
their department's work; only the reporter can confirm/reopen; resolve requires an after-photo.

## Database

- PostgreSQL (Supabase pooler `aws-1-eu-west-1.pooler.supabase.com:6543`) in schema **`nagarsetu`**
  (`DB_SCHEMA`, separate from EduPilot), SQLite file mirrors the same schema.
- Schema is portable (`TEXT` ids/timestamps, `REAL`, `INTEGER` flags) so the identical DDL and
  the statement mirror work on both. UUID primary keys generated in app code.
- Team schema (`Untitled.sql`) is preserved verbatim at `src/db/team-postgres-schema.sql`;
  its tables are merged into `src/db/schema.sql` (44 tables). Spec-relevant tables have full APIs;
  far-future tables (sensors, vehicles, budgets, …) are migrated to both DBs and reserved.
  Notable adaptations: `phone_or_email` → separate unique `email`/`phone`;
  priority parts stored both as `score_*` columns and `priority_breakdown` JSON;
  `outbox` stores the replayable statement + params (`target`, `status`, `attempts`).
- **Never commit `.env`** (contains the connection string). Rotate the DB password if it was
  shared outside the team.

## Chattogram geo seed (full hierarchy)

`npm run seed:chittagong` rebuilds `geo_locations` in both databases with the complete
Chattogram Division tree (filtered dataset in `src/db/chittagong-geo-source.json`, from
[nuhil/bangladesh-geocode](https://github.com/nuhil/bangladesh-geocode)):

**Division (1) → District (11) → Upazila (104) → Union (950)**, plus **Thana (1) → Post Office (336 with postcodes)**
under Chattogram district for city-corporation post offices. Nodes carry Bangla names and
dataset coordinates where available (`centroid_lat/lng`); `boundary_geojson` is reserved for
official polygons. APIs: `GET /api/geo/divisions|districts|upazilas|unions|post-offices|tree`.

## API docs

- Swagger UI: `http://localhost:4000/api-docs` (OpenAPI JSON at `/api-docs/openapi.json`)
- Spec is generated from the Postman collection: `npm run generate:openapi` (regenerate after collection changes)

## Postman

Import both files from `postman/`:

- `postman/NagarSetu.postman_collection.json` — 82 requests covering all 79 routes (folders: Health, Auth, Users, Meta & Geo, Issues, Workflow, Comments, Notifications, Admin, Ops, Announcements/QR/Trips, Stats)
- `postman/NagarSetu.postman_environment.json` — `base_url` + empty token variables (no secrets)

Run order: start server + seed → send the three **Login** requests (tokens auto-save) → **Categories/Departments** (ids auto-save) → **Create issue** (`issue_id` auto-saves) → Workflow folder (verify → assign → start → resolve with photo) → Confirm in the Citizen folder. Regenerate anytime with `node postman/generate-collection.mjs`.

## Verified

- `npm test` — 9/9 unit tests.
- `npm run seed` — 8 users, 5 categories/departments, 12 simulated issues in PostgreSQL **and** SQLite mirror.
- `npm run smoke` — full flow (create → duplicate 409 → support → verify → assign → start →
  resolve with after-photo → citizen confirm → timeline/dashboard/queue/notifications/guest view)
  passes against PostgreSQL-primary **and** SQLite-only modes.
- Outbox replay verified SQLite → PostgreSQL.
