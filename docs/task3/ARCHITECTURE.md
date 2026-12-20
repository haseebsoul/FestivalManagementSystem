# Architecture — Task 3 (P27)

- **Frontend**: React/Vite SPA. Role areas: public, participant, organizer,
  judge, admin. Task 3 pages under `frontend/src/pages/{admin,organizer,public}`
  with adjacent CSS using design-system tokens. API calls via
  `frontend/src/services/api.js` (`/api` base in production) and Task 3
  wrappers; mutating Task 3 calls send `Idempotency-Key`.
- **Backend**: Node/Express, Mongoose/MongoDB (replica set for transactions),
  server-side sessions + CSRF. Task 3 services in
  `backend/src/services/task3/` (scheduling, billing, settlement, attendance,
  judges, evaluation/publication, appeals, audit, reports, cancellation,
  venue capacity). Task 1/2 services preserved.
- **Time**: Festival clock is authoritative; all display/scheduling in
  Asia/Karachi (PKT). Session inputs require explicit-offset ISO instants.
- **Money**: Integer paisa; voluntary refund entitlement rounded half-up to
  whole PKR; display formatting only at the edge.
- **Concurrency**: Mongo transactions + write-point barriers (festival
  schedule, event, participant, judge), optimistic versions on
  session/venue/payment/invoice/attendance, idempotency records per mutation.
- **Audit**: Append-only `AuditLog` (Mongoose immutable fields + hooks),
  festival-time stamped, secret-redacted, actor or "System".
- **Deployment**: Frontend on Vercel (rewrites `/api/*` to backend), backend
  on Render (`render.yaml` blueprint), MongoDB Atlas. See runbook.
