# NagarSetu — BrainForge Team 7 (YSSE Innovation 1.0)

Citizen-reporting platform for city problems (waste, roads, waterlogging, streetlights,
public spaces): citizens report with photo + location, duplicates become supports,
authorities work a transparent priority queue, and resolution is confirmed by the citizen.

## Live URLs (Vercel)

| | URL |
|---|---|
| Frontend | https://frontend-virid-ten-b0rfop29hl.vercel.app |
| Backend API | https://backend-xi-tan.vercel.app/api |
| Swagger docs | https://backend-xi-tan.vercel.app/api-docs/ |
| Health | https://backend-xi-tan.vercel.app/api/health |

- Local development: frontend `http://localhost:5173`, backend `http://localhost:4000/api`.
- The frontend auto-selects local vs live backend (`VITE_API_URL` override supported).

## Run locally

```powershell
# Backend
cd backend
npm install
npm run seed               # demo accounts + simulated issues (PostgreSQL + SQLite)
npm run seed:chittagong    # full Chattogram geo tree: division > district > upazila > union + post offices
npm run dev                # http://localhost:4000

# Frontend (another terminal)
cd frontend
npm install
npm run dev                # http://localhost:5173
```

- API docs (Swagger): http://localhost:4000/api-docs
- Health / DB status: http://localhost:4000/api/health
- Postman: import `backend/postman/NagarSetu.postman_collection.json` +
  `backend/postman/NagarSetu.postman_environment.json`
- Demo logins (password `123`): `admin@gmail.com` (admin),
  `citizen@nagarsetu.demo`, `rahim@nagarsetu.demo` (citizen),
  `waste@nagarsetu.demo` (department)

Full backend documentation: **[backend/README.md](backend/README.md)**

## Branches

- `main` — default/integration branch
- `montaherul` — backend development branch (kept in sync with `main`)
