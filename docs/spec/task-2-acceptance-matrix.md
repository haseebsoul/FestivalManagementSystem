# Task 2 Acceptance Matrix

Every row requires an automated backend/API test. Rows marked UI also require direct-link, refresh, keyboard and four-width browser checks. A row is not complete until the named test output exists.

| ID | Requirement | Implementation surface | Acceptance evidence |
|---|---|---|---|
| A01 | Workshop entry has exactly one participant | Entry service / validator | Reject zero or multiple workshop members |
| A02 | Competition entry has 2–4 accepted members including captain | Team and entry services | Accept roster sizes 2 and 4; reject 1 and 5 |
| A03 | Entry consumes one event place regardless of team size | Occupancy service | Team of four increases occupancy by one |
| A04 | Public capacity, occupancy, vacancies and queue size are current | Public event serializer | Values match legacy registrations + entries |
| A05 | Full open event accepts waiting claims until closing | Entry service | Full capacity creates Waiting entry |
| A06 | Open vacancy + member at five confirmations is declined | Allowance service | No Entry or notice is created |
| A07 | Full event + member at five confirmations may wait | Entry service | Waiting persists and consumes zero allowance |
| A08 | Maximum five Confirmed entries across open and closed events | Allowance service | Sixth direct confirmation rejected |
| A09 | Team confirmation counts for every member | Allowance service | Allowance increments for all roster members |
| A10 | Waiting consumes no allowance | Allowance service | Allowance query excludes Waiting |
| A11 | Priority is B > A > C | Waiting-list service | B promoted before A and C |
| A12 | Earlier submission wins within division | Waiting-list service | Older submittedAt promoted first |
| A13 | Same-minute tie is deterministic | Event sequence allocator | Lower sequence wins |
| A14 | Blocked claim retains queue position | Settlement service | Later eligibility promotes in original order |
| A15 | Existing waiting claims precede new applicants | Entry service | Eligible waiting entry gets open seat first |
| A16 | Global settlement uses fee descending then event code text ascending | Settlement service | Cross-event fee/tie fixture matches exact order |
| A17 | No eligible vacancy remains unfilled | Settlement service | Settlement loops until no eligible claim remains |
| A18 | Only captain can submit competition entry | Entry service | Non-captain gets 403 and no mutation |
| A19 | No participant appears in two active entries for one event | Entry index / transaction | Duplicate concurrent submissions yield one active entry |
| A20 | Participant belongs to one team per competition | Team unique multikey index | Concurrent team formation yields one membership |
| A21 | Different competitions allow different teams | Team model | Same user joins one team in each of two competitions |
| A22 | Only captain invites/revokes; only recipient accepts/declines | Invitation service | Role/identity matrix yields 403 or 404 and no mutation |
| A23 | One pending invite per team/recipient | Invitation partial unique index | Duplicate request rejected; one pending record |
| A24 | Invitation tokens are hashed, single-use and expire | Invitation service | Raw token absent from DB; replay/expired rejected |
| A25 | Joining/forming team expires other competition invites | Team/invitation services | Other invitations become expired and notices created |
| A26 | Invitation/revocation/acceptance/refusal notices go to correct parties | Notification service | Exact recipient set and one notice per change |
| A27 | Confirmation/waiting locks roster and expires pending team invitations | Entry service | Membership mutation rejected after active entry |
| A28 | Withdrawal unlocks team; fresh entry gets new ID and no old priority | Withdrawal service | Old Entry terminal; new Entry has new ID/sequence |
| A29 | Owner withdrawal requires a reason | Organizer entry route | Missing reason rejected without mutation |
| A30 | Only entrant/captain/owner withdraws before close | Withdrawal service | Unauthorized and after-close requests have no mutation |
| A31 | Repeated withdrawal has no further effect or notice | Withdrawal service | Second request idempotent; notice count unchanged |
| A32 | Member may leave only unlocked team; captain transfers first | Team service | Locked leave rejected; captain leave without transfer rejected |
| A33 | Team captain transfer is to an accepted member | Team service | Non-member transfer rejected |
| A34 | History retains immutable original snapshot and timestamps | Entry history query | Promotion keeps ID/submittedAt; confirmedAt appears once |
| A35 | Organizer sees only own event entries | Organizer controller | Owner gets data; different organizer gets 404/403 |
| A36 | Organizer sees capacity/claims/rosters/blockers | Organizer serializer | Blockers list every allowance-exhausted member |
| A37 | Notice read state and unread count persist | Notification API | Refresh/new session retains readAt and count |
| A38 | Invalid/unauthorized actions create no records or notices | All mutation services | Before/after collection snapshots match |
| A39 | One clock advance processes every crossed closing time | Clock processor | Multi-event close sweep expires each eligible pending item |
| A40 | Closing expires invitations/waiting and unlocks waiting teams; confirmations stand | Clock processor | Confirmed entry remains; Waiting becomes Expired |
| A41 | Only Asia/Karachi festival clock governs business decisions | All services | Tests use fixed festival clock while system clock differs |
| A42 | Concurrent last-seat requests never overbook | Transactions | Replica-set simultaneous Promise.all results in one confirmation |
| A43 | Concurrent requests cannot exceed a member's allowance | Transactions | Simultaneous requests across events cap at five |
| A44 | Duplicate POST does not create a second active entry | Idempotency | Same idempotency key / duplicate request returns one entry |
| A45 | Task 1 registration records are read-only and counted | Legacy adapter | Existing rows unchanged and count as occupied + allowance |
| A46 | Participant views support direct links, refresh and mobile navigation | Frontend routes | All role-protected routes survive reload and four widths |
| A47 | Organizer entry inspector supports direct link and refresh | Frontend route | Owner route resolves; other owner cannot retrieve data |
| A48 | HTTPS production and private assessment access | Release | Live HTTPS checks and credentials shared outside GitHub |

## Required negative-path checks
- Validation failure, duplicate invite, expired token, wrong recipient, non-captain entry, unauthorized withdrawal, owner withdrawal without reason, closed event mutation, locked roster mutation and stale festival clock must leave all business records and notification counts unchanged.
- Database unique-index conflicts must map to a stable client error and must not leak raw database messages.
