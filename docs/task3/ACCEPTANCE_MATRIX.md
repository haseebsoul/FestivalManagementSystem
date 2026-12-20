# Task 3 Acceptance Matrix

This matrix maps the CSC336 Final Task 3 / P27 phase requirements to executable regression coverage. Local verification (2026-12-20): backend 127/127 tests pass, frontend 33/33 tests pass, and the frontend production build succeeds. See TEST_EVIDENCE.md. Re-run the Phase 8 gates below before submission; counts change as tests are added.

| Phase | Acceptance area | Invariants / acceptance checks | Test coverage |
|---|---|---|---|
| 0 — Foundation and regression baseline | Authentication, authorization, Task 2 compatibility, transaction and festival clock | Existing login/session behavior; role boundaries; legacy Task 1/2 compatibility; authoritative festival clock; transaction serialization; withdrawal authorization | `backend/tests/authApi.test.js`; `backend/tests/authorizationApi.test.js`; `backend/tests/coreApi.test.js`; `backend/tests/task2WorkflowApi.test.js`; `backend/tests/task2/clockSweep.test.js`; `backend/tests/task2/publicAvailabilityApi.test.js`; `backend/tests/task2/settlementService.test.js`; `backend/tests/task2/task2Models.test.js`; `backend/tests/task2/transactionConcurrency.test.js`; `backend/tests/task2/withdrawalAuthorizationApi.test.js` |
| 1 — Venues and program scheduling | Venue CRUD, schedule allocation, conflict detection and optimistic concurrency | Unique venue codes; capacity cannot undercut allocations; PKT 09:00–18:00 half-hour windows; three festival days; venue, participant and judge overlap checks; back-to-back allowance; idempotent scheduling; stale version rejection; unscheduled published events remain visible | `backend/tests/task3/phase1Scheduling.test.js`; `backend/tests/task3/judges.test.js`; `backend/tests/task3/attendance.test.js` |
| 2 — Invoicing and simulated payments | Invoice creation, early-bird calculation, payment submission and verification | One invoice per confirmed entry; half-up paisa discount; zero-charge settlement; one pending payment; full-balance payments; normalized globally unique references; rejection reason; fresh replacement reference; statement access by submitted roster members | `backend/tests/task3/billing.test.js` |
| 3 — Waiting-list settlement and refunds | Withdrawal settlement, priority, allowance and refund installments | Fee/code/division/queue precedence; blocked claims retain position; five-entry allowance; 90% voluntary refund rounded half-up to whole PKR; 100% organizer/admin verified-payment refunds; void unpaid balance and pending payments; installment cap and unique transaction ID | `backend/tests/task3/settlementTask3.test.js`; `backend/tests/task2/settlementService.test.js`; `backend/tests/task2/transactionConcurrency.test.js` |
| 4 — Attendance and qualification | Attendance opening, roster lock, marks, finalization and eligibility | Registration-close boundary; scheduled venue/session lock; all members marked; unsettled member cannot be present; immutable finalized attendance; captain plus 75% qualification; workshops record attendance without scoring | `backend/tests/task3/attendance.test.js` |
| 5 — Judges and cancellation | Judge assignment, scope, overlap and event cancellation | Exactly three distinct judges; judge-specific workspaces; first submitted evaluation locks assignments; judge overlap conflicts; cancellation cutoff; release venue/judges; invitation revocation; withdrawals; full verified-payment refund entitlement; no reopen | `backend/tests/task3/judges.test.js`; `backend/tests/task3/cancellation.test.js`; `backend/tests/task3/phase1Scheduling.test.js` |
| 6 — Evaluation, scoring, ranking and publication | Draft/submitted versions, scoring and public snapshot | Assigned-judge-only access; integer 0–100 criteria; finalized qualified attendance; immutable submitted versions; current submission selection; organizer ownership; three evaluations per qualified team; 45/35/20 weighting; unrounded tie-breaks; consecutive ranks (no duplicates); half-up display; unranked exclusions; unpublished results hidden; notification on publication | `backend/tests/task3/phase6Publication.test.js`; `backend/tests/task3/judges.test.js` |
| 7 — Appeals, audit and reporting | Appeal window/rulings, immutable publication history, audit and financial reporting | Captain-only ranked-team appeals; one appeal per criterion per team; first-publication 24-hour window; pending appeal remains actionable; stale publication refresh; one admin ruling with reason; accepted appeal creates a new publication without rewriting evaluations; append-only redacted audit; System actor label; admin-only filters/reports; integer-paisa totals and pre-cancellation payment breakdown | `backend/tests/task3/phase7AppealsAudit.test.js`; `backend/tests/task3/phase6Publication.test.js` |
| 8 — Concurrency, idempotency and final regression | Concurrent scheduling, roster admission, waiting-list settlement, billing and cancellation | Exactly one concurrent venue booking wins; stale concurrent moves are rejected; shared participants and judges cannot occupy overlapping sessions; scheduling and cancellation remain consistent; immediately confirmed entry submission rejects an overlapping scheduled commitment; waitlisted applications remain eligible for the queue and are checked before promotion; conflicting waiting claims remain active and retain queue position; schedule allocation, entry creation and waiting-list settlement serialize through the festival scheduling barrier; idempotent replay and payment/refund atomicity; transaction operations are sequential | `backend/tests/task3/phase8ConcurrencyRegression.test.js`; `backend/tests/task2/settlementService.test.js`; `backend/tests/task2/transactionConcurrency.test.js`; all Task 3 test files listed above |

## Phase 8 execution gates

Run from the repository root:

```powershell
npm --prefix backend test
npm --prefix frontend test -- --run
npm --prefix frontend run build
```

The backend test command uses Node's built-in test runner. Frontend tests run with Vitest in CI mode, and the final command performs the production Vite build.

## Master Directive compliance matrix (2026-12-20)

| # | Criterion | Status | Evidence |
|---|---|---|---|
| 1 | Voluntary refund 90% whole-PKR half-up; organizer 100% | PASS | `backend/tests/task3/directive.test.js`, `settlementTask3.test.js` |
| 2 | Cancellation until attendance opens, idempotent repeat, 100% incl. withdrawn | PASS | `backend/tests/task3/cancellation.test.js` |
| 3 | Draft requires finalized attendance + qualification | PASS | `backend/tests/task3/phase6Publication.test.js`, `judges.test.js` |
| 4 | Preview privacy (counts only) | PASS | `phase6Publication.test.js` |
| 5 | Evaluation locked after publication; versions preserved | PASS | `phase6Publication.test.js` |
| 6 | Historical publication versions + selector UI | PASS | `phase6Publication.test.js`; public results page |
| 7 | Audit coverage incl. schedule/attendance/withdrawal/promotion | PASS | `directive.test.js`, `phase7AppealsAudit.test.js` |
| 8 | Joint organizer+event reports, outstanding/net, history lookup API+UI | PASS | `directive.test.js`; Admin reports page |
| 9 | Organizer judge assignment (own, exactly 3, overlap, lock) | PASS | `judges.test.js` |
| 10 | Appeals per criterion, 24h window, refresh, notifications | PASS | `phase7AppealsAudit.test.js` |
| 11 | Ranking weights/tie-breaks/consecutive ranks/2dp display | PASS | `phase6Publication.test.js` |
| 12 | Venue unique code; admitted-seat capacity; reduction guard | PASS | `phase1Scheduling.test.js` |
| 13 | Scheduling PKT/conflicts/retrieve/stale/concurrent | PASS | `phase1Scheduling.test.js`, `phase8ConcurrencyRegression.test.js` |
| 14 | Payments full-balance/unique reference/statement access | PASS | `billing.test.js` |
| 15 | Waiting-list order/allowance/queue preservation | PASS | `settlementTask3.test.js`, task2 settlement tests |
| 16 | Attendance open/lock/finalize/immutable/visibility | PASS | `attendance.test.js` |
| 17 | Security/privacy sweep, no secrets in working tree | PASS | authorization tests; pattern secret scan 2026-12-20 |
| 18 | Frontend role workflows + responsive | PASS | Headless-Chromium check: 35 pages x 375/768/1280/1440 = 140 checks, 0 page-level overflow; screenshots reviewed; Task 3 editorial design tokens applied to Task 3 surfaces + shared shell only (Task 1/2 UI untouched per owner note) |
| — | Push to GitHub | BLOCKED | haseebsoul access unconfirmed |
| — | Deploy frontend/backend | BLOCKED | dashboard access/branch unverified |
| — | Production appeal-index migration | BLOCKED | needs production DB approval |
| — | Live data cleanup + seeding | BLOCKED | needs admin/production access |
| — | Browser responsive visual check 375/768/1280/1440 | PASS | 140 checks, 0 overflow; visual bugs fixed and re-screenshotted (see TEST_EVIDENCE) |
| — | 12 seeded events with posters + staggered registration/session timings | PASS | seed dry-run/idempotency verified locally; production seeding still BLOCKED below |

Counts: PASS 20, PARTIAL 0, FAIL 0, BLOCKED 4, NOT TESTED 0.
