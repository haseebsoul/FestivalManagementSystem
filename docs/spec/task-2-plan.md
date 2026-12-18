# Task 2 Implementation Plan

**Goal:** Implement the full P27 Task 2 participant/team registration workflow, fair waiting-list settlement, organizer inspection and persistent notices without replacing Task 1.

**Architecture:** Add a separate Entry/Team/Invitation/Notification domain with transactional services and unique indexes. Keep Task 1 Registration read-only and count it in occupancy and allowance. Add Task 2 routes and UI through scoped modules; protected auth files remain unchanged.

**Tech Stack:** Node.js, Express, Mongoose, MongoDB replica-set transactions, node:test, Supertest, mongodb-memory-server, Nodemailer SMTP adapter, React, React Router, existing Phosphor/Framer Motion/Sonner packages.

**Spec:** docs/spec/task-2-spec.md, docs/spec/task-2-data-model.md, docs/spec/task-2-api-contract.md and docs/spec/task-2-acceptance-matrix.md.

## Global constraints
- Task 1 baseline remains ancestor and unchanged.
- Task 2 work only on feature/task-2-registration-workflow.
- Never edit AuthContext.jsx, ProtectedRoute.jsx, main.jsx or api.js.
- Never run a migration against live Atlas.
- Use Asia/Karachi festival clock for every business rule.
- Transactions must be tested on MongoDB replica-set mode.
- No hardcoded secrets; SMTP credentials only through environment variables.
- Every new JSX file has adjacent CSS; no hardcoded hex colors in new CSS.
- Responsive widths: 375px, 768px, 1280px, 1440px.
- Commit one logical implementation unit at a time; stop at a failed verification gate.

## Unit 1 — Models and indexes
Create Entry, Team, Invitation and Notification models, indexes, migration dry-run and schema/index tests. Extend Event/User only if a specific concurrency or sequence invariant requires it and document the extension.

## Unit 2 — Transaction foundations
Implement a reusable withTransaction helper, retries/error mapping and event/user write serialization. Test concurrent last-seat requests, allowance race, duplicate submissions and rollback-on-invalid-action.

## Unit 3 — Teams
Implement team creation, roster reads, member leave, captain transfer, one-team-per-competition constraints and roster-open validation.

## Unit 4 — Invitations
Implement token hashing, registered-email recipient lookup, send/revoke/accept/decline, expiration of other competition invitations and SMTP delivery after commit.

## Unit 5 — Roster locking and clock
Lock teams when an entry becomes Confirmed or Waiting. Unlock on withdrawal or waiting expiry. Advance processing handles each crossed event closing time in order using the persisted festival clock.

## Unit 6 — Settlement and notices
Implement B > A > C ordering, submittedAt + event sequence, retained blocked claims, fee-descending/event-code text ordering, global vacancy settlement, notice dedupe and persistent read/unread state.

## Unit 7 — UI
Implement Task 2 participant pages and organizer inspector; integrate existing event detail/directory/dashboard/manage-event views and role navigation. Use direct routes and refresh-safe API reads.

## Final convergence
Run the complete acceptance matrix; backend tests; frontend build; route, role and owner checks; responsive screenshots and overflow tests; verify protected file hashes and Task 1 regressions. Prepare deployment only after owner review.
