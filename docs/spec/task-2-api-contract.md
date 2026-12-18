# Task 2 API Contract (Proposed)

All endpoints are under /api and use existing session authentication, CSRF protection and role middleware. All mutations must be transactional/idempotent where specified. Error responses follow the current { success: false, message } convention and must not expose raw database errors.

## Participant overview and event visibility
- GET /participant/task2/overview
  - Returns festivalClockAt, confirmedEntryCount, allowanceLimit=5, remainingAllowance, current entries and summary counts.
- GET /participant/task2/events/:code/availability
  - Returns capacity, occupied, vacancies, queueSize, state, myEntry (if any), myAllowance and action availability.
- GET /events and GET /events/:code
  - Task 2 additive public fields: occupied, vacancies, queueSize, and availability as appropriate. Existing fields and response shape remain backward compatible.

## Participant entries
- POST /participant/task2/events/:code/entries
  - Workshop body: { memberIds: [currentParticipantId] } or no memberIds (server binds requester).
  - Competition body: { teamId }.
  - Only the authenticated participant may create a Workshop entry. Only the current captain may submit a Competition team; server loads the complete accepted roster.
  - Returns created/persisted entry and decision status (confirmed or waiting).
- GET /participant/task2/entries
  - Returns current and historical entries for the authenticated participant, including original snapshot, event code, status, submittedAt and confirmedAt.
- GET /participant/task2/allowance
  - Returns confirmed total, limit=5, remaining and itemized legacy/new contributions.
- POST /participant/task2/entries/:entryId/withdraw
  - Workshop entrant or captain recorded on original team entry may withdraw. Optional participant reason.
  - Repeated withdrawal is idempotent and produces no second notification.

## Teams
- GET /participant/task2/teams
  - Returns teams for the authenticated participant, including competition code, captain, accepted roster, lock state and entry status.
- POST /participant/task2/teams
  - Body { eventCode, name }. Only a published open Competition; requester becomes captain.
- GET /participant/task2/teams/:teamId
  - Team details only for accepted member or authorized captain.
- POST /participant/task2/teams/:teamId/invitations
  - Body { email }. Only current captain; email must resolve to a registered participant; event must be open; team unlocked; roster below four.
- DELETE /participant/task2/invitations/:invitationId
  - Only captain may revoke their own team's pending invitation.
- POST /participant/task2/invitations/:token/accept
  - Only recipient whose authenticated email/account matches invitation; token hash, status, event state and capacity/team constraints rechecked transactionally.
- POST /participant/task2/invitations/:token/decline
  - Only recipient; terminal state and notice are committed transactionally.
- POST /participant/task2/teams/:teamId/leave
  - Member may leave an unlocked team while registration is open. Captain must transfer first.
- POST /participant/task2/teams/:teamId/transfer-captain
  - Body { newCaptainId }. Only current captain; new captain must be an accepted member; team unlocked and registration open.

## Invitations and notices
- GET /participant/task2/invitations?direction=received|sent|all
  - Separate sent/received records with event, team, sender, recipient, times, status and email delivery state.
- GET /participant/task2/notifications?page=1&unreadOnly=false
  - Returns persisted notices and unreadCount.
- PATCH /participant/task2/notifications/:notificationId/read
  - Marks one recipient-owned notice as read; repeated calls do not create a new notice.
- PATCH /participant/task2/notifications/read-all
  - Marks all current user's unread notices as read.

## Organizer inspection
- GET /organizer/task2/events/:code/entries
  - Server verifies event is owned by req.user. Returns capacity, occupancy, vacancies, queueSize, confirmed entries, ordered waiting claims, original rosters and every currently blocking member for each waiting claim.
- POST /organizer/task2/events/:code/entries/:entryId/withdraw
  - Body { reason } where reason is required and non-empty. Only event owner; registration must be open.

## Invitation token/email handling
- Raw token is never returned in API responses or persisted. It is included only in the outbound invitation URL/email.
- Email send is performed after database commit through the generic SMTP adapter. Delivery status is returned/stored without rolling back the invitation.
- APP_BASE_URL provides the origin for direct links; invitation link opens the protected recipient invitation view.

## State and error semantics
- Registration state uses the stored Asia/Karachi festivalClockAt only.
- Closed/Upcoming entry, team and invitation mutations return 409 without business-record or notice mutation.
- Unauthorized ownership/identity returns 403 or privacy-preserving 404 without mutation.
- Allowance exceeded with an available place returns 409 and no Entry or Notification.
- Full event may accept Waiting even when allowance is exhausted.
- Unique-index and write-conflict errors map to deterministic 409/retry behavior. Never return database internals.
- All timestamps are ISO-8601 instants; client renders them in Asia/Karachi.
