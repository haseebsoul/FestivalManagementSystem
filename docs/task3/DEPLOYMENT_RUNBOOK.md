# Deployment Runbook — Task 3 (P27)

## Live endpoints (checked read-only 2026-12-20)
- Frontend: https://festival-management-system.vercel.app (HTTP 200)
- Backend: https://festival-management-api.onrender.com
- Health: `GET /api/health` (also via frontend rewrite `/api/health`)
- Status at last check: healthy but **pre-fix build** with test data.
  Render free tier cold start ~15 s on first request.

> WARNING: The directive's claim that Render may deploy from
> `feature/task-3-phase1-scheduling` rather than `main` is **UNVERIFIED /
> BLOCKED** — no dashboard access. Never assume pushing to `main` deploys
> both frontend and backend. Confirm the deploy branch in each dashboard.

## Environment variables (names only; never commit values)
Backend (Render): `NODE_ENV`, `PORT`, `MONGODB_URI`, `CLIENT_ORIGIN`
(exact frontend origin), `SESSION_NAME`, `SESSION_SECRET`,
`SESSION_MAX_AGE_MS`, `SESSION_COOKIE_SECURE=true` (production),
`SESSION_COOKIE_SAME_SITE` (`none` + secure for cross-site cookies),
`TRUST_PROXY`, `APP_BASE_URL`, `FESTIVAL_TIMEZONE=Asia/Karachi`,
optional SMTP: `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`,
`SMTP_PASS`, `SMTP_FROM`. Bootstrap (first admin only):
`BOOTSTRAP_ADMIN_NAME/EMAIL/PASSWORD`.
Frontend (Vercel): `VITE_API_BASE_URL` optional — production defaults to
`/api`, which `frontend/vercel.json` rewrites to the Render backend.
`render.yaml` declares secrets with `sync: false` (set in dashboard).

## Deploy procedure (manual, approval-gated)
1. Review the handoff patch; commit; push to the branch each dashboard
   actually deploys (verify first — see warning above).
2. Confirm env vars present in Render + Vercel dashboards.
3. **Appeal index migration** (production DB, before/with backend deploy):
   drop legacy unique index `one_appeal_per_ranked_team_event` on the
   appeals collection so one-appeal-per-criterion works; ensure
   `one_appeal_per_criterion_per_team_event`
   (`{eventId:1, entryId:1, criterion:1}` unique) exists. No code in this
   repo drops indexes automatically.
4. Deploy backend, check `/api/health`; deploy frontend, check home page.
5. Seed readiness data (dry run first):
   `npm --prefix backend run seed:task3` (plan only), then with env set:
   `SEED_CONFIRM=yes npm --prefix backend run seed:task3 -- --apply`.
   Creates only missing venues (default HALLA/HALLB/LAB1 or
   `SEED_VENUES_JSON`) and organizer/judge accounts from `SEED_*` env vars;
   never overwrites or deletes. Passwords only from env, never printed.
6. Clean live test data via admin UI (unpublish/cancel test events, set
   festival title/dates/clock), backfill invoices if needed
   (Admin → Payments → Backfill missing invoices).
7. End-to-end live check per role; share assessment credentials privately.
