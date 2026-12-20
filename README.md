# NagarSetu — BrainForge Team 7 (YSSE Innovation 1.0)

Citizen-reporting platform for city problems (waste, roads, waterlogging, streetlights,
public spaces): citizens report with photo + location, duplicates become supports,
authorities work a transparent priority queue, and resolution is confirmed by the citizen.

**This repo currently contains the backend + database.** The React frontend is a
separate part (see the build-spec PDF) and talks to this API only.

## Run the backend

```powershell
cd backend
npm install
npm run seed               # demo accounts + simulated issues (PostgreSQL + SQLite)
npm run seed:chittagong    # full Chattogram geo tree: division > district > upazila > union + post offices
npm run dev                # http://localhost:4000
```

- API docs (Swagger): http://localhost:4000/api-docs
- Health / DB status: http://localhost:4000/api/health
- Postman: import `backend/postman/NagarSetu.postman_collection.json` +
  `backend/postman/NagarSetu.postman_environment.json`
- Demo logins (password `Demo@1234`): `admin@nagarsetu.demo`,
  `citizen@nagarsetu.demo`, `waste@nagarsetu.demo` (department)

Full backend documentation: **[backend/README.md](backend/README.md)**

## Branches

- `main` — default/integration branch
- `montaherul` — backend development branch (kept in sync with `main`)
