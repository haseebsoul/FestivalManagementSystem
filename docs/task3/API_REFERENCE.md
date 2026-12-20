# Task 3 API Reference

Base URL: `/api`

All JSON responses use the existing API envelope. Mutating endpoints marked **Required** must receive an `Idempotency-Key` header (1–128 non-whitespace characters). Replaying the same key and request returns the stored response; reusing it for another payload or operation in the same actor/scope returns `409 IDEMPOTENCY_KEY_REUSED`.

| Method | Path | Role | Idempotency-Key | Principal request fields | Principal error codes |
|---|---|---|---|---|---|
| GET | `/task3/scheduling/program` | Public | None | — | — |
| GET | `/task3/scheduling/venues` | Admin, Organizer | None | — | `FORBIDDEN` |
| POST | `/task3/scheduling/venues` | Admin | None | `code, name, location, capacity, facilities` | `INVALID_INPUT, DUPLICATE_VENUE_CODE, DUPLICATE_VENUE_NAME` |
| PATCH | `/task3/scheduling/venues/:venueId` | Admin | None | Venue fields, `expectedVersion` | `INVALID_INPUT, STALE_VERSION, ATTENDANCE_LOCKED, VENUE_CAPACITY_IN_USE, DUPLICATE_VENUE_CODE, DUPLICATE_VENUE_NAME` |
| DELETE | `/task3/scheduling/venues/:venueId` | Admin | None | `expectedVersion` | `STALE_VERSION, VENUE_HAS_ALLOCATIONS` |
| GET | `/task3/scheduling/events/:eventId/session` | Owning organizer | None | — | `EVENT_NOT_FOUND_OR_NOT_OWNED` |
| POST | `/task3/scheduling/events/:eventId/session` | Owning organizer | Required | `venueId, startsAt, endsAt, expectedVersion: 0, expectedVenueVersion` | `INVALID_INPUT, INVALID_VERSION, IDEMPOTENCY_KEY_REQUIRED, IDEMPOTENCY_KEY_REUSED, EVENT_NOT_FOUND_OR_NOT_OWNED, OUTSIDE_FESTIVAL_DATES, INVALID_TIME_INCREMENT, OUTSIDE_VENUE_HOURS, VENUE_CAPACITY_INSUFFICIENT, VENUE_TIME_CONFLICT, PARTICIPANT_TIME_CONFLICT, JUDGE_TIME_CONFLICT, STALE_VERSION, EVENT_ALREADY_SCHEDULED` |
| PATCH | `/task3/scheduling/events/:eventId/session` | Owning organizer | Required | `venueId, startsAt, endsAt, expectedVersion, expectedVenueVersion` | `INVALID_INPUT, IDEMPOTENCY_KEY_REQUIRED, IDEMPOTENCY_KEY_REUSED, EVENT_NOT_FOUND_OR_NOT_OWNED, OUTSIDE_FESTIVAL_DATES, INVALID_TIME_INCREMENT, OUTSIDE_VENUE_HOURS, VENUE_CAPACITY_INSUFFICIENT, VENUE_TIME_CONFLICT, PARTICIPANT_TIME_CONFLICT, JUDGE_TIME_CONFLICT, STALE_VERSION, SESSION_NOT_FOUND, ATTENDANCE_LOCKED` |
| GET | `/task3/billing/statements/:entryId` | Submitted participant | None | — | `NOT_FOUND, FORBIDDEN` |
| POST | `/task3/billing/entries/:entryId/payments` | Entrant or recorded team captain | Required | `amountPaisa, reference` | `INVALID_INPUT, NOT_FOUND, FORBIDDEN, CONFLICT, IDEMPOTENCY_KEY_REUSED` |
| GET | `/task3/billing/admin/payments/pending` | Admin | None | — | `FORBIDDEN` |
| POST | `/task3/billing/admin/payments/:paymentId/verify` | Admin | Required | `expectedVersion` | `STALE_VERSION, CONFLICT, IDEMPOTENCY_KEY_REUSED` |
| POST | `/task3/billing/admin/payments/:paymentId/reject` | Admin | Required | `expectedVersion, rejectionReason` | `INVALID_INPUT, STALE_VERSION, IDEMPOTENCY_KEY_REUSED` |
| POST | `/task3/billing/admin/invoices/backfill` | Admin | None | — | Existing invoice/model errors |
| GET | `/task3/settlement/refunds/due` | Admin | None | — | `FORBIDDEN` |
| POST | `/task3/settlement/refunds/installments` | Admin | Required | `entryId, amountPaisa, transactionId, expectedInvoiceVersion` | `INVALID_INPUT, CONFLICT, STALE_VERSION, IDEMPOTENCY_KEY_REUSED` |
| POST | `/task3/settlement/entries/:entryId/withdraw` | Admin | None | `reason` | `NOT_FOUND, FORBIDDEN, CONFLICT` |
| GET | `/task3/attendance/admin/events/:eventId/entries` | Admin | None | — | `NOT_FOUND, FORBIDDEN` |
| GET | `/task3/attendance/entries/:entryId` | Submitted participant, owning organizer, admin | None | — | `NOT_FOUND, FORBIDDEN` |
| POST | `/task3/attendance/events/:eventId/open` | Owning organizer, admin | Required | — | `INVALID_INPUT, FORBIDDEN, NOT_FOUND, SESSION_NOT_FOUND, ATTENDANCE_NOT_OPEN, IDEMPOTENCY_KEY_REUSED` |
| PATCH | `/task3/attendance/entries/:entryId/marks` | Owning organizer, admin | Required | `participantId, status, expectedVersion` | `INVALID_INPUT, FORBIDDEN, NOT_FOUND, ATTENDANCE_NOT_OPEN, ATTENDANCE_FINALIZED, STALE_VERSION` |
| POST | `/task3/attendance/entries/:entryId/finalize` | Owning organizer, admin | Required | `expectedVersion` | `INVALID_INPUT, FORBIDDEN, NOT_FOUND, ATTENDANCE_INCOMPLETE, STALE_VERSION` |
| POST | `/task3/judges/admin/events/:eventId/assignments` | Admin | Required | `judgeIds` (exactly three distinct judges) | `INVALID_INPUT, FORBIDDEN, NOT_FOUND, JUDGE_ASSIGNMENTS_LOCKED, JUDGE_TIME_CONFLICT, IDEMPOTENCY_KEY_REUSED` |
| POST | `/task3/judges/organizer/events/:eventId/assignments` | Owning organizer | Required | `judgeIds` (exactly three distinct judges) | `INVALID_INPUT, FORBIDDEN, NOT_FOUND, SESSION_NOT_FOUND, JUDGE_ASSIGNMENTS_LOCKED, JUDGE_TIME_CONFLICT, ATTENDANCE_LOCKED, IDEMPOTENCY_KEY_REUSED` |
| GET | `/task3/judges/available` | Admin, Organizer | None | — | `FORBIDDEN` |
| GET | `/task3/judges/events/:eventId/assignments` | Admin, owning organizer | None | — | `FORBIDDEN, NOT_FOUND` |
| GET | `/task3/judges/my/assignments` | Judge | None | — | `FORBIDDEN` |
| GET | `/task3/judges/events/:eventId/eligible-entries` | Assigned judge | None | — | `FORBIDDEN, NOT_FOUND` |
| POST | `/task3/judges/entries/:entryId/evaluations/submit` | Assigned judge | Required | `scores, expectedRevision` | `INVALID_INPUT, FORBIDDEN, INCOMPLETE_EVALUATION, INVALID_SCORE, ATTENDANCE_NOT_FINALIZED, STALE_VERSION, IDEMPOTENCY_KEY_REUSED` |
| POST | `/task3/cancellations/:eventId` | Admin | Required | `reason` | `INVALID_INPUT, NOT_FOUND, EVENT_ALREADY_CANCELLED, ATTENDANCE_ALREADY_OPEN, IDEMPOTENCY_KEY_REUSED` |
| GET | `/task3/evaluations/public/:eventCode` | Public | None | Optional `?version=` historical publication version; response includes `availableVersions` | `NOT_FOUND, RESULTS_NOT_PUBLISHED, INVALID_INPUT` |
| GET | `/task3/evaluations/my` | Judge | None | — | `INVALID_INPUT, FORBIDDEN` |
| PUT | `/task3/evaluations/entries/:entryId/draft` | Assigned judge | Required | `scores, expectedRevision` | `INVALID_INPUT, FORBIDDEN, NOT_FOUND, INVALID_SCORE, STALE_VERSION, IDEMPOTENCY_KEY_REUSED` |
| POST | `/task3/evaluations/entries/:entryId/submit` | Assigned judge | Required | `scores, expectedRevision` | `INVALID_INPUT, FORBIDDEN, NOT_FOUND, INCOMPLETE_EVALUATION, INVALID_SCORE, ATTENDANCE_NOT_FINALIZED, STALE_VERSION, IDEMPOTENCY_KEY_REUSED` |
| GET | `/task3/evaluations/events/:eventId/preview` | Owning organizer | None | — | `NOT_FOUND, FORBIDDEN, JUDGE_ASSIGNMENT_INCOMPLETE, MISSING_EVALUATIONS, NO_QUALIFIED_TEAMS` |
| POST | `/task3/evaluations/events/:eventId/publish` | Owning organizer | Required | — | `NOT_FOUND, FORBIDDEN, INVALID_EVENT_FORMAT, JUDGE_ASSIGNMENT_INCOMPLETE, MISSING_EVALUATIONS, NO_QUALIFIED_TEAMS, RESULTS_ALREADY_PUBLISHED, IDEMPOTENCY_KEY_REUSED` |
| POST | `/task3/events/:eventId/entries/:entryId/appeals` | Recorded team captain | Required | `criterion, challengeReason` | `INVALID_INPUT, FORBIDDEN, NOT_FOUND, RESULTS_NOT_PUBLISHED, TEAM_NOT_RANKED, APPEAL_WINDOW_NOT_OPEN, APPEAL_WINDOW_CLOSED, APPEAL_ALREADY_SUBMITTED, IDEMPOTENCY_KEY_REUSED` |
| GET | `/task3/admin/appeals` | Admin | None | Optional `status, eventId` | `FORBIDDEN, INVALID_INPUT` |
| POST | `/task3/admin/appeals/:appealId/refresh` | Admin | Required | — | `NOT_FOUND, RESULTS_NOT_PUBLISHED, FORBIDDEN, IDEMPOTENCY_KEY_REUSED` |
| POST | `/task3/admin/appeals/:appealId/rule` | Admin | Required | `decision, decisionReason, replacementScore` (score required for acceptance) | `INVALID_INPUT, DECISION_REASON_REQUIRED, INVALID_REPLACEMENT_SCORE, SCORE_UNCHANGED, APPEAL_ALREADY_DECIDED, STALE_PUBLICATION_VERSION, TEAM_NOT_RANKED, IDEMPOTENCY_KEY_REUSED` |
| GET | `/task3/admin/audit` | Admin | None | Optional `eventId, actorId, resourceType, action, page, limit` | `FORBIDDEN, INVALID_INPUT` |
| GET | `/task3/admin/reports/financial` | Admin | None | Optional `organizerId, eventId` (joint AND filter) | `FORBIDDEN, INVALID_INPUT` |
| GET | `/task3/admin/reports/status` | Admin | None | Optional `organizerId, eventId` (joint AND filter) | `FORBIDDEN, INVALID_INPUT` |
| GET | `/task3/admin/history` | Admin | None | Exactly one of `entryId`, `paymentReference` | `FORBIDDEN, INVALID_INPUT, NOT_FOUND` |

## Concurrency and version rules

- Venue, session, payment, invoice, attendance and draft mutations use their documented `expectedVersion` / `expectedRevision` values where applicable.
- A stale write returns `409 STALE_VERSION`; clients must reload and submit against the new version.
- Payment and refund amounts are integer paisa. Refund installments cannot exceed the remaining refund entitlement.
- Scheduling intervals are half-open: adjacent sessions may share a boundary, but overlapping intervals cannot share a venue, participant or judge.
- Schedule allocation, confirmed-entry creation and waiting-list settlement coordinate through a transactional festival-level scheduling revision barrier. Competing operations retry against the committed state rather than validating against an obsolete roster snapshot.
- Entry submission for an already-scheduled event rejects an overlapping participant commitment with `409 PARTICIPANT_TIME_CONFLICT` when the entry would be confirmed immediately. An application that must enter the waiting list is retained; the schedule conflict is checked again before promotion.
- Waiting-list settlement does not promote a claim when one of its members has a confirmed entry in another event with an overlapping session. The claim remains active and retains its original queue position so a later settlement can reconsider it.
- The program and published-results endpoints are public. Program sessions include the session `version` (for `expectedVersion` when moving) and venue code; published results include the event `id` (for the captain appeal endpoint). Organizers may list venues (read-only) to schedule their events; venue writes remain admin-only.
- `GET /task3/settlement/refunds/due` lists void invoices whose refund entitlement exceeds the amount already paid out, with `remainingRefundPaisa` and the invoice `version` needed as `expectedInvoiceVersion` for the next installment. Draft and unpublished judge evaluations are never returned by public endpoints.
- All festival business-time decisions use the P27 festival clock in `Asia/Karachi`.

## Directive semantics (2026-12-20)

- Voluntary withdrawal refund entitlement = 90% of verified payments rounded
  half-up to whole PKR (capped at verified total); organizer/admin/cancellation
  = 100% verified.
- Cancellation is allowed until attendance opens; repeating a cancellation
  returns the existing record (`alreadyCancelled: true`) with no side effects.
- Appeals are unique per criterion per team per event
  (`one_appeal_per_criterion_per_team_event`); production must drop the legacy
  `one_appeal_per_ranked_team_event` index (see DEPLOYMENT_RUNBOOK.md).
- Organizer preview before publication returns counts only, no scores.
  Evaluation draft/submit after publication return `409 RESULTS_ALREADY_PUBLISHED`.
- Ranks are consecutive from 1 with no duplicates; ordering uses unrounded
  weighted total (45/35/20), then unrounded Design average, then earlier
  entry submission.
- Venue capacity counts admitted entries (Workshop 1 seat, Competition 4
  seats per admitted team); conflict errors identify the conflicting
  session/event/venue without exposing private rosters.
- Financial reports: verified receipts only; pending shown separately;
  rejected/void never counted; `netRetainedPaisa = verified - refundsPaid`;
  outstanding is per-invoice `max(0, entitlement - paid)` summed.
- Events carry an optional `imageUrl` poster (https URL or site-relative
  path such as `/events/hackathon.svg`, max 2048 chars, `null` clears it).
  It is accepted on organizer event create/update and returned by the
  organizer, public catalogue/detail and program payloads.
