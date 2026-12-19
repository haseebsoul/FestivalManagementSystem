# Task 2 Design Decisions and Execution Record

## Baseline and scope
- Approved base: main at 1e4ae14ddaff8df931ce27f12475eb99f9cb7ae9.
- Task 1 baseline: 0e7be3b2429d426275274820c804827e29a066f4 remains an unchanged ancestor.
- Work branch: feature/task-2-registration-workflow.
- Task 2 adds a separate Entry/Team/Invitation/Notification domain; it does not replace Task 1 Registration.
- Protected frontend files: AuthContext.jsx, ProtectedRoute.jsx, main.jsx and api.js.
- Task 2 API calls are added through task2Api.js, wrapping apiRequest().

## Architecture commit record
- Architecture and hygiene commit: 8f073670ad2db106aa0856bc989ca1b4d395d005.
- Architecture follow-up: this commit clarifies the Task 2 exception in docs/spec/constitution.md and records the actual architecture gate in docs/spec/task-2-tasks.md.
- Branch compare after the architecture commit: one commit ahead of main, zero behind; only documentation files changed.
- Main remained at 1e4ae14ddaff8df931ce27f12475eb99f9cb7ae9 when checked.
- No application source, package manifests, lockfiles, auth files or database records were changed by the architecture commit.

## Data model decisions
- Entry stores the immutable submission snapshot and mutable lifecycle state. It includes eventId/code, format, member IDs, roster snapshots, original captain, captured division/rank, submittedAt, sequence, confirmedAt, status, withdrawal/expiry metadata and an active flag.
- Team stores competition/event identity, name, captain, accepted member IDs, accepted member snapshots, roster lock and lock-owning entry reference. An unlocked pre-entry team may contain only its captain; entry submission requires 2–4 accepted members.
- Invitation is a durable state machine. Raw tokens are never stored; only SHA-256 token hashes, expiry, recipient binding and outcome timestamps are persisted.
- Notification stores one durable record per change/recipient with a unique dedupe key and readAt state.
- Do not embed unbounded invitation, history or notification arrays in User or Team documents.

## Unique constraints and concurrency
- Team unique multikey index {eventId, memberIds} prevents one participant being in two teams for one competition.
- Team unique index {eventId, captainId} prevents a participant captaining more than one team in the same competition.
- Invitation partial unique index {teamId, recipientId} where status is pending prevents duplicate outstanding invitations to the same person on a team.
- Entry partial unique multikey index {eventId, memberIds} where active is true prevents a participant appearing in two active entries for one event.
- Entry submission and global settlement use MongoDB transactions. User documents are also written transactionally to serialize allowance checks when one participant is involved in concurrent events.
- Event document is used as the per-event sequence/capacity serialization point; a stable sequence counter determines tie order.

## Legacy Task 1 registrations — read-only
- Existing Registration documents are not migrated, rewritten, deleted or converted into fabricated teams.
- They count as one confirmed place and one confirmed allowance for the registered participant, including closed events.
- They block the same participant from entering that event again.
- Their history is labeled as legacy Task 1. Old competition registrations remain individually represented; no two-to-four-member roster/captain is invented.
- New occupancy/allowance calculations always combine legacy Registration rows and Task 2 Entry rows.
- Event.registrationCount remains a Task 1 compatibility counter; Task 2 code must not trust it as the sole source for occupancy.

## Migration
- backend/scripts/migrateTask2Entries.js is an inspection and index preparation tool, not a live data converter.
- It is idempotent and defaults to --dry-run.
- It reports collection counts, legacy Registration counts, duplicate/invalid candidates and index operations before any local apply.
- It must reject NODE_ENV=production, mongodb+srv connection URIs and Atlas hostnames. It must never accept a live Atlas target.
- A local/test apply mode, if implemented, must require an explicit --apply-local flag and a non-production non-Atlas URI.
- No migration is to be run against the production Atlas database.

## Transaction test dependency
- Add mongodb-memory-server as a backend devDependency and synchronize backend/package-lock.json.
- Configure MongoMemoryReplSet with a single-node replica set for transaction integration tests; a standalone mongod is not sufficient for withTransaction().
- Tests use node:test and Supertest. Each suite owns and cleans up its in-memory replica set.
- Never point integration tests at production Atlas.

## Generic SMTP adapter
- Add nodemailer as a backend runtime dependency and keep provider configuration generic.
- Environment variables: SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASS, SMTP_FROM, and APP_BASE_URL.
- SMTP_PASS and SMTP_USER are secrets and must exist only in hosting environment configuration / private local .env files.
- No provider-specific API, mailbox credentials or secrets are committed.
- Persist invitation and notification state first. Send email only after the transaction commits; delivery failure is recorded and must not roll back a committed invite.
- Invitations/revocations create durable in-app notices even if SMTP delivery is unavailable. Email is best-effort with retry-safe state.

## UI decisions
- Use existing @phosphor-icons/react (weight="duotone"), framer-motion, sonner and existing Button component.
- Sonner is for transient feedback only. Durable notices and unread counts always come from MongoDB.
- New JSX files have adjacent CSS files and use design-system tokens.
- Dates/time render in Asia/Karachi. The frontend does not compute authoritative event state from the device clock.

## Verification limitations at architecture commit
- The GitHub repository connector can create and inspect commits, but this session has no writable local repository checkout.
- A direct git clone was attempted and failed because github.com could not be resolved by the container.
- Backend test execution, frontend npm build, dependency install and Playwright viewport checks are therefore not claimed as run here.


## Task 2 Batch 2 UI contract decisions

- Task 2 screens call only the routes present in the Batch 1 route files. The public Events directory does not display occupancy, vacancies or queue counts because its response does not contain those fields. Participant Event Details fetches the dedicated availability endpoint instead.
- Competition team disband and captain-only member removal controls are omitted because Batch 1 has no corresponding routes. Captain leave remains blocked by the server until captaincy transfers.
- Team lock UI renders locked/unlocked state and the server lockedAt timestamp. It does not create a client countdown because the team response does not contain a lock deadline.
- Invitation history uses the durable status returned by the list API. The token landing view submits accept/decline to the server, never displays/logs the token, and removes it from the URL after success or terminal 400/404/409 responses. A wrong-account 403 retains the link so the visitor can sign into the intended account. The endpoint's common 409 response does not distinguish expired, revoked and already-used tokens.
- Entry status labels preserve actual Batch 1 values: confirmed, waiting, withdrawn and expired. The UI does not substitute registered, queued or settled when those values are not in the model.
- Schedule overlap is not inferred from registration-window overlap because no session start/end or overlap field is exposed by the Task 2 invitation/entry APIs.
- Organizer withdrawal renders only the returned unchanged and promotedEntries fields. It does not infer that a participant notice was created because that flag is absent.
- A 10-character withdrawal reason is a frontend validation requirement for both participant and organizer forms; Batch 1 validates a non-empty owner reason.
- The sonner Toaster is mounted once in App.jsx for transient messages. Persistent notices and unread counts are always read from the notification API.
- Batch 2 adds no dependencies and does not modify protected auth/router/API/bootstrap/page-style files.

## API quality gates: C7-C9

**Recorded:** 2026-12-18 20:25:25 -08:00

The C7-C9 verification sequence establishes automated API regression coverage alongside frontend regression and production-build checks.

- C7 added focused API coverage for authentication, session security, role authorization, resource ownership, core user workflows, Task 2 entries, teams, invitations and notices.
- C8 replaced deprecated Mongoose update options with `returnDocument: 'after'` and corrected the Express rate-limit middleware to use the named `rateLimit` export.
- C9 reruns the backend TAP suite, frontend Vitest suite and frontend production build before recording the verification evidence.

The automated gates are regression evidence. They do not substitute for manual browser acceptance, accessibility checks, production verification or deployment approval. The C9 verification record is maintained in `docs/verification/c7-c9-verification.md`.
