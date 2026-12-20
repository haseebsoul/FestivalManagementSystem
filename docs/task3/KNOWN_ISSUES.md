# Known Issues — Task 3 (P27)

## Blocked on access/approval
- Push to `haseebsoul/FestivalManagementSystem`: access unconfirmed.
- Deploy: live site still serves the pre-fix build; Vercel/Render dashboard
  branch/env verification unavailable. The claim that Render deploys from
  `feature/task-3-phase1-scheduling` rather than `main` is UNVERIFIED.
- Live data is test junk (3 unscheduled test events, no venues/sessions);
  cleanup + seeding need admin/production access.
- Production appeal index migration not run (see runbook).
- `backend-review.txt` / `integration-review.txt` deletion decision pending.

## Limitations
- Render free tier cold start (~15 s first request observed 2026-12-20).
- Audit append-only is enforced at Mongoose level; direct driver writes
  (`bulkWrite`) bypass hooks.
- Venue name uniqueness is service-level case-insensitive; DB index is
  case-sensitive (code uniqueness is DB-enforced).
- Legacy dead pages (`AdminPages.jsx`, `OrganizerPages.jsx`,
  `ParticipantPages.jsx`, `PublicPages.jsx`) are unimported and stale;
  runtime-harmless, deletion needs owner approval.
- `frontend/src/services/api.js` (listed protected in AGENTS.md) was edited
  minimally: production API base now defaults to `/api` instead of
  `http://localhost:5000/api` when `VITE_API_BASE_URL` is unset.
- Task 1/2-only UI (participant dashboard/teams/invitations/profile,
  entry-history timeline, notifications) intentionally NOT redesigned,
  per owner note; only Task 3 surfaces + shared shell/tokens changed.
- Payment-reject uses `window.prompt`; withdraw/cancel use `window.confirm`.
