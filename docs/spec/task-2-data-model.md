# Task 2 MongoDB Data Model

## Design principles
- Shape documents around participant and organizer access patterns.
- Store bounded roster snapshots in Entry because every history view must preserve the submission-time roster and captain.
- Keep invitations, entries and notifications in separate collections because they have independent lifecycle, query and retention behavior.
- Do not store unbounded histories or notifications inside User/Team arrays.
- All event/team/user references use ObjectId; eventCode is copied as an immutable display/audit key.
- Use transactions and conditional unique indexes for cross-document invariants.

## Entry
Fields:
- eventId, eventCode, format
- memberIds: ObjectId[] (one for workshop, 2–4 for competition)
- originalRoster: [{ participantId, name, email, division }]
- originalCaptainId and originalCaptainSnapshot
- submissionDivision and divisionRankSnapshot (B=0, A=1, C=2)
- submittedAt (festival-clock instant), sequence (monotonic per event)
- status: confirmed | waiting | withdrawn | expired
- active: true only for confirmed/waiting
- confirmedAt (null until first confirmation; set exactly once)
- withdrawnAt, withdrawnBy, withdrawalReason
- expiredAt, createdAt, updatedAt
- idempotencyKey scoped to submitter/event when supplied

Indexes:
- { eventId: 1, memberIds: 1 } unique with partialFilterExpression { active: true } — no member in two active entries for one event.
- { eventId: 1, status: 1, divisionRankSnapshot: 1, submittedAt: 1, sequence: 1 } — ordered queue and status inspection.
- { memberIds: 1, status: 1, confirmedAt: 1 } — participant history/allowance.
- { idempotencyKey: 1 } unique sparse/partial where key exists.
- { eventId: 1, sequence: 1 } unique — deterministic sequence per event.

Lifecycle:
- Waiting and Confirmed are active.
- Only Confirmed occupies a place and consumes allowance.
- Promotion changes Waiting to Confirmed, preserves _id/submittedAt/sequence/snapshot and sets confirmedAt once.
- Withdrawn and Expired are inactive historical records.
- A withdrawn/re-entered member receives a new Entry _id and sequence.

## Team
Fields:
- eventId, eventCode (the event must be a published Competition)
- name
- captainId
- memberIds (accepted roster, includes captain; one to four while assembling)
- memberSnapshots: [{ participantId, name, email, division }]
- locked (boolean)
- lockedByEntryId, lockedAt, unlockedAt
- createdAt, updatedAt

Indexes:
- { eventId: 1, memberIds: 1 } unique — one team per person per competition.
- { eventId: 1, captainId: 1 } unique — one captain record per person per competition.
- { eventId: 1, name: 1 } unique — team names are unique within the same competition (case-normalized).
- { eventId: 1, locked: 1, updatedAt: -1 } — organizer/team inspection.

Team assembly may temporarily have only the captain; competition entry submission requires 2–4 accepted members. A locked team cannot be mutated, leave, transfer captaincy or accept another invite.

## Invitation
Fields:
- teamId, eventId, eventCode
- senderId (captain at send time)
- recipientId (must resolve to a registered participant)
- recipientEmail (normalized copy)
- tokenHash (SHA-256 digest; raw token is sent only by email)
- status: pending | accepted | declined | revoked | expired
- createdAt, expiresAt, acceptedAt, declinedAt, revokedAt, expiredAt
- emailDeliveryStatus: queued | sent | failed | not-configured
- emailLastErrorCode (sanitized; no credential or raw payload)
- outcomeActorId

Indexes:
- { teamId: 1, recipientId: 1 } unique with partialFilterExpression { status: "pending" }.
- { tokenHash: 1 } unique.
- { recipientId: 1, status: 1, createdAt: -1 }.
- { senderId: 1, status: 1, createdAt: -1 }.
- { eventId: 1, recipientId: 1, status: 1 } — expire other pending invites for a participant in the same competition.

Invitation expires at or before event.closingAt. The token is single-use; accepted/declined/revoked/expired tokens cannot be replayed.

## Notification
Fields:
- recipientId
- eventId, eventCode
- entryId (nullable), teamId (nullable)
- changeId (unique identifier for the business change)
- dedupeKey = changeId + recipientId
- action (invited | invitation-revoked | invitation-accepted | invitation-declined | confirmed | waiting | promoted | withdrawn | expired)
- reason (optional)
- title, message
- createdAt, readAt (null = unread)

Indexes:
- { recipientId: 1, createdAt: -1 } — inbox.
- { recipientId: 1, readAt: 1, createdAt: -1 } — unread count and read filtering.
- { dedupeKey: 1 } unique — exactly one notice per change/recipient.

## Existing collections and compatibility
- User: add only narrow Task 2 coordination fields if concurrency tests demonstrate they are needed (for example a monotonic allowanceRevision); do not alter role or auth fields.
- Event: add Task 2 event sequence/capacity serialization metadata; preserve all existing event fields and publication/schedule rules.
- Registration: remains unchanged and read-only to Task 2.
- Legacy occupancy for an event = count of Registration records + count of active Confirmed Task 2 Entries. Waiting entries never occupy capacity.
- Legacy allowance for a participant = count of their Registration records + count of their member participation in active Confirmed Task 2 Entries. Existing closed-event registrations still count.
- Legacy records block duplicate membership in the same event. Do not invent a team roster/captain for legacy competition registrations.

## Index rollout and migration
- Index creation is run against local replica-set test DB first and then a non-production clone if available.
- Migration script defaults to --dry-run, reports the proposed index operations and legacy record counts, and rejects production/Atlas targets.
- No production Atlas migration or destructive change is permitted by this specification.
