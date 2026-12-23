# Security checklist

| Check | Done | Where |
|---|---|---|
| Server-side validation of the application form | Yes | `shared/validate-application.js`, used by `src/applications.js` |
| Client-side validation (same rules as the server) | Yes | `public/validate-application.js` (same file as `shared/`) |
| Rate limit on the apply endpoint (5 per 10 min per IP, answers 429 + `Retry-After`) | Yes | `src/security.js` |
| Secure headers: CSP, nosniff, Referrer-Policy, X-Frame-Options, Permissions-Policy | Yes | `src/security.js` |
| `X-Powered-By` header removed | Yes | `src/app.js` |
| Parameterized queries (`?` placeholders, no user text inside SQL) | Yes | `src/app.js`, `src/applications.js` |
| LIKE search escapes `%` and `_` | Yes | `src/app.js` |
| Request body size limit (20kb) | Yes | `src/app.js` |
| Only `http:` and `https:` links accepted (blocks `javascript:` and `data:`) | Yes | `isSafeUrl` |
| Page renders API data with `textContent`, never `innerHTML` | Yes | `public/board.js` |
| Logs never contain name, email, link or message | Yes | `src/applications.js` (tested) |
| Request logs hold no query strings, bodies or applicant details | Yes | `src/app.js` (tested) |
| Clean shutdown on SIGTERM | Yes | `src/server.js` |
| No passwords or keys in code; `.env` and `data/*.db` are in `.gitignore` | Yes | `.gitignore` |

## Not covered (next steps)
- No login, so the create/update/delete internship endpoints are open. Add authentication before real use.
- The rate limit is kept in memory, so it resets when the server restarts. Use a shared store for several servers.
- If deployed behind a proxy, set `app.set('trust proxy', 1)` so `req.ip` is the real visitor.
