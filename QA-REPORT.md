# QA report

## 1. Regression (automated, done)
`npm test`: **tests 25, pass 25, fail 0** (see `TEST-EVIDENCE.txt`). Covers list, filters, pagination, create, update, delete, error shapes, applications (201, 400, 404, 409, 429), security headers, SQL injection, log privacy, health and readiness, and `fetchJson` retries.

## 2. Accessibility
Checked in the code:
- Page language set, one `h1`, skip link, landmarks (`header`, `main`, search form).
- Every input has a visible `label`; errors use `aria-describedby`, `aria-invalid` and `role="alert"`.
- Loading and result messages use `role="status"` (`aria-live="polite"`); the list sets `aria-busy`.
- Visible focus ring, 44px minimum touch targets, `prefers-reduced-motion` respected, dialog opens with focus on the first field.

Colour contrast, calculated from the palette (WCAG AA needs 4.5:1):

| Pair | Ratio |
|---|---|
| Light: text on page | 15.4:1 |
| Light: muted text on card | 7.2:1 |
| Light: button text | 7.3:1 |
| Light: error text | 6.6:1 |
| Dark: text on page | 15.9:1 |
| Dark: muted text on card | 7.6:1 |
| Dark: button text | 6.9:1 |
| Dark: error text | 7.2:1 |

Browser audit (**fill in after you run it**): Chrome DevTools, Lighthouse tab, Accessibility.
| Page | Score |
|---|---|
| Home (mobile) | ____ |

## 3. Performance (**fill in after you run it**)
No frontend framework, no images, three small scripts, one stylesheet. Lighthouse, Performance, Mobile:
| Metric | Result |
|---|---|
| Performance score | ____ |
| LCP | ____ |

## 4. Security (done)
See `SECURITY.md`. Covered by automated tests: validation, rate limit, headers, SQL injection, log privacy.

## 5. Mobile (**check by hand**)
In Chrome press F12, then the phone icon, choose a phone size.
- [ ] Cards stack in one column and nothing scrolls sideways.
- [ ] Filters and the apply form are easy to use.
- [ ] Apply with an empty form, then with correct details.

## 6. Manual regression
- [ ] Stop the server, reload: error plus **Retry**. Start the server, Retry works.
- [ ] Apply twice with the same email: "already applied".
- [ ] Closed internship has a disabled button.
