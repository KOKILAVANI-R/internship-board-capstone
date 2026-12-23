# Test report

Command: `npm test` (Node.js built-in test runner)
Result: **tests 25, pass 25, fail 0**

## Automated checks (all passed)
| Case | Expected | Actual |
|---|---|---|
| Valid application | 201, `status: ok`, `internship_id` returned | 201 as expected |
| Empty name | 400, details name the `name` field | 400 as expected |
| Wrong email (`not-an-email`) | 400, details name the `email` field | 400 as expected |
| `javascript:` portfolio link | 400, details name `portfolio_url` | 400 as expected |
| Same email twice (different letter case) | 409 `DUPLICATE_APPLICATION` | 409 as expected |
| Closed internship (INT-108) | 409 `APPLICATIONS_CLOSED` | 409 as expected |
| Unknown internship | 404 | 404 as expected |
| Too many requests (limit 3) | 4th request is 429 with `Retry-After` | 429 as expected |
| Search `' OR 1=1 --` | 200 with 0 results, SQL unchanged | as expected |
| Security headers | CSP, nosniff, Referrer-Policy, no `X-Powered-By` | present |
| Logs after an application | No name, email, link or message | clean |
| `fetchJson` with 503, 503, 200 | Retries, then returns 200 | 3 calls, 200 |
| `fetchJson` with 404 | No retry | 1 call |
| `fetchJson` when the network is down | Rejects after the retries | rejected |

| `/api/health` and `/api/ready` | 200; 503 if the database is broken | as expected |
| Request log | method, path, status, ms only | as expected |

Full output: `TEST-EVIDENCE.txt`.

## Manual browser checks (tick after you try them)
- [ ] List loads with "Showing X of 24" and Load more works.
- [ ] Stop the server, reload: error message and **Retry** button appear. Start the server, click Retry: list loads.
- [ ] Apply on INT-101 with an empty form: field errors show, focus moves to the first one.
- [ ] Apply with correct details: success message, dialog closes.
- [ ] Apply again with the same email: "already applied" message.
