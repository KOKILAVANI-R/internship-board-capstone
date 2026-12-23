# Internship Board

A full-stack internship portal. Visitors browse and filter internships, then apply with a form that is checked in the browser and again on the server.

**Live app:** ADD-YOUR-RENDER-LINK-HERE
**Walkthrough video:** ADD-YOUR-VIDEO-LINK-HERE

## Features
- Internship list with search (title or skill), domain and mode filters, "Load more" and clear empty, loading and error states (with Retry).
- Apply form: same validation rules in the browser and on the server, field-level errors, duplicate and closed-internship handling.
- Mobile first layout, keyboard friendly, light and dark mode, 44px touch targets.
- REST API with one JSON envelope for every success and error.

## Tech
Node.js 22.13+, Express 5, SQLite (`node:sqlite`, built in), plain HTML/CSS/JS. No frontend build step.

## Run locally
```
npm install
npm run seed      # optional: the server also seeds an empty database on start
npm start         # http://localhost:4000
npm test          # 25 tests
```
Copy `.env.example` to `.env` to change `PORT` or `DB_FILE`.

## API
| Method | Path | Notes |
|---|---|---|
| GET | `/api/internships?q=&domain=&mode=&page=&pageSize=` | List, paginated |
| GET/POST/PATCH/DELETE | `/api/internships[/:id]` | See `api_contract.md` |
| POST | `/api/internships/:id/applications` | 201, 400, 404, 409, 429 |
| GET | `/api/health` | Process is alive |
| GET | `/api/ready` | Database answers (503 if not) |

## Engineering decisions
- **One origin:** Express serves `public/` and the API, so there is no CORS setup to get wrong.
- **One rule file:** `shared/validate-application.js` is used by the browser and the server, so they cannot disagree (`public/validate-application.js` is a copy).
- **Security without extra packages:** rate limit, secure headers and parameterized SQL are small and tested. See `SECURITY.md`.
- **Logging:** one JSON line per request (method, path, status, ms). Query strings, bodies and applicant details are never logged. Tested.
- **Health checks:** `/api/health` for liveness and `/api/ready` for readiness. Render uses `/api/ready`.
- **Resilience:** `fetchJson` retries 5xx and network errors with backoff, never 4xx. The server shuts down cleanly on SIGTERM.

## Deploy (Render, free)
1. Push this repo to GitHub.
2. On render.com choose **New, Web Service**, connect the repo. `render.yaml` fills the settings (build `npm install`, start `npm start`, health check `/api/ready`).
3. After the deploy, open the live URL and paste it at the top of this README.

Free instances use temporary disk, so applications reset on redeploy. For real use, switch to a persistent disk or a hosted database.

## Quality evidence
- `TEST-EVIDENCE.txt`: output of `npm test`.
- `QA-REPORT.md`: accessibility, performance, security and regression checks.
- `SECURITY.md`: security checklist.
- `WALKTHROUGH.md`: script for the walkthrough video.

## Next steps
Login for admin endpoints, a persistent database, email confirmation for applicants, an admin view of applications.
