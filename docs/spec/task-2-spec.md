# Task 2 — Complete Domain Specification (CSC336 / P27)

## Purpose
At the University Technology Festival, participants enter workshops individually and competitions as teams. The application must manage event capacity, confirmed entries, waiting claims, team membership, invitation lifecycle, the five-entry allowance, withdrawals, priority settlement, notices and organizer inspection using the official festival clock.

This specification preserves the existing Task 1 authentication, authorization, event ownership and festival profile unless a narrow Task 2 integration is explicitly required.

## 1. Event entry and participant visibility
1. A workshop entry represents exactly one participant.
2. A competition entry represents exactly one team containing 2–4 accepted members, including its captain.
3. Each entry consumes exactly one place in the event, regardless of team size.
4. Participants can see authoritative event capacity, occupancy, vacancies, queue size, their own entry status, and whether they may request a place or join the waiting list.
5. Participants can review confirmed entries, waiting entries, their complete entry history and remaining confirmed-entry allowance.
6. An event accepts new requests only while its registration state is Open according to the stored festival clock.
7. A full event remains open to waiting requests until its registration closing time.

## 2. Competition teams
1. While a published competition's registration is Open, a participant may create a named team and becomes its captain.
2. The captain is an accepted member and counts toward the maximum of four.
3. A participant may represent different teams in different competitions.
4. A participant may belong to only one team in a given competition.
5. Participants can identify teams by competition code and inspect captain, accepted roster, outstanding invitations and entry registration status.
6. A team may be assembled while its roster is unlocked. It must have 2–4 accepted members before the captain submits a competition entry.
7. Only the captain may submit a team entry, and must submit the complete accepted roster in one request.
8. Membership changes and leaving are allowed only while registration is Open and the roster is unlocked.
9. A member may leave an unlocked team. A captain must transfer captaincy to another accepted member before leaving.
10. A team roster and captaincy lock when its entry becomes Confirmed or Waiting.
11. Withdrawal or waiting-list expiry unlocks the team. A confirmed entry locks the team until a permitted withdrawal; once closing time is reached, confirmations stand.

## 3. Allowance and capacity
1. Each participant may hold at most five Confirmed entries across the entire festival.
2. The allowance includes confirmed entries for events whose registration has already closed.
3. A confirmed team entry counts once against every accepted team member's allowance.
4. Waiting entries consume no allowance.
5. A valid entry may join the waiting list even if one or more members have reached the five-entry allowance.
6. If a place is available, a new request must be declined when any member has already reached the allowance.
7. A full event may accept a valid waiting claim even when a member is at the allowance limit.
8. A place is counted as occupied only by a confirmed entry or a read-only legacy Task 1 registration. Waiting claims consume no place.
9. No place may remain vacant while an eligible waiting claim exists.

## 4. Waiting-list priority
Within each event, waiting entries are ordered by:
1. Division B before Division A before Division C.
2. Earlier submittedAt within the same division.
3. A monotonically increasing event sequence to break same-minute or identical timestamp ties deterministically.

The division is captured from the workshop entrant or the competition captain recorded on the team entry at submission time. It does not change if the user's profile changes later.

An entry blocked by any member's allowance retains its original queue position. The organizer view identifies every member currently blocking a claim.

Existing eligible waiting entries take precedence over new applicants when a place is available.

## 5. Cross-event settlement
1. After a withdrawal, all eligible waiting claims across all Open events with vacancies are considered for settlement.
2. Among Open events with vacancies, the event with the highest entry fee is processed first.
3. Equal-fee events are ordered by ascending event code using text comparison, not numeric parsing or locale-dependent numeric collation.
4. Within each event, the priority order in section 4 applies.
5. Settlement never displaces an existing confirmation.
6. A claim is promoted only if every member remains below five confirmed entries at the moment of confirmation.
7. Promotion preserves the original entry ID, original roster, original captain, division snapshot, submission time and sequence. It records the actual confirmation time.
8. Settlement repeats until no vacancy can be filled by an eligible waiting claim.

## 6. Organizer inspection and withdrawals
1. An organizer may inspect only events they own.
2. For each owned event, the organizer sees capacity, occupancy, vacancies, queue size, ordered claims, rosters, entry status and every member blocking a claim.
3. Only the workshop entrant, the captain recorded on a competition entry, or the event owner may withdraw an active entry.
4. Withdrawal is allowed only before that event's registration closing time.
5. The event owner must supply a non-empty withdrawal reason. The reason is retained and included in notices.
6. Participant-initiated withdrawal may include an optional reason.
7. Withdrawal of a waiting entry consumes no seat and releases no allowance.
8. Withdrawal of a confirmed entry releases one event place and one allowance for each member.
9. Repeating a withdrawal has no further effect and creates no duplicate notices.
10. A fresh entry after withdrawal receives a new ID and no former priority.

## 7. Invitations
1. Only the captain may invite an already-registered participant by email or revoke an outstanding invitation.
2. Only a recipient may accept or decline their invitation.
3. A team cannot have two outstanding invitations for the same recipient.
4. An invitation reserves no event place and consumes no allowance.
5. Invitees receive notice of invitations and revocations. Captains receive notice of acceptance and refusal.
6. Joining or forming a team expires that participant's other pending invitations for the same competition.
7. Invitation records distinguish received invitations from sent invitations and preserve competition, team, sender, recipient, time and final outcome.
8. Invitation tokens are cryptographically random, stored only as hashes, single-use, bound to recipient and expire no later than registration closing time.
9. Invitation and revocation email delivery uses a provider-neutral SMTP adapter. In-app notices remain durable even when email delivery fails.

## 8. Entry lifecycle and history
1. Confirmed and Waiting are both active entry statuses.
2. No participant may appear in two active entries for the same event.
3. Confirmation and waiting-list placement lock team roster and captaincy and expire the team's outstanding invitations.
4. Withdrawal unlocks the team.
5. Only Confirmed consumes a place and allowance.
6. Repeated or invalid operations do not mutate records, create a second active entry or emit notices.
7. Every member's history retains entry ID, event code, original roster and captain, submission time, actual confirmation time where applicable and current status.
8. Promotion preserves the original ID and submission time.
9. Withdrawn/expired entries remain historical and never regain prior queue priority.

## 9. Persistent notices
1. Every entrant receives the initial decision, promotion, withdrawal (including owner reason) and waiting-list expiry as applicable.
2. Each change generates exactly one dated notice per recipient identifying event, action and relevant team or entry.
3. Invitation recipients receive invitation and revocation notices; captains receive acceptance and refusal notices.
4. Rejected, invalid, unauthorized or repeated actions generate no notices.
5. Participants can mark notices as read.
6. Read state and unread counts persist across browser refresh and sessions.
7. Notification creation is transactionally coupled to the business change and protected by a unique change/recipient key.

## 10. Festival clock and closing
1. The festival clock in Asia/Karachi governs every registration, invitation, membership, withdrawal, roster-lock and expiry decision.
2. At each event closing time, pending invitations and Waiting entries for that event expire.
3. Waiting teams unlock; Confirmed entries remain confirmed and stand.
4. A single clock advance that crosses multiple event closing times processes every crossed closing time in chronological order.
5. No business rule may use server-local time or browser device time as an authority.

## 11. Concurrency, idempotency and failure atomicity
1. Simultaneous requests cannot overbook capacity or allow a participant beyond five Confirmed entries.
2. Competing requests for the same member/event cannot create two active entries.
3. Concurrent membership changes cannot place one participant in two teams for the same competition.
4. Duplicate submissions are idempotent or rejected without a second active record.
5. Invalid and unauthorized actions leave business records and notification records unchanged.
6. Entry, roster, allowance, event occupancy, invitation outcomes and notices must commit atomically where they form one business decision.

## 12. Roles, routing and delivery
1. Existing session authentication and role authorization remain authoritative.
2. Participant APIs require participant role.
3. Organizer APIs require organizer role and an owner-scoped event lookup.
4. New views support direct links, browser refresh and mobile navigation.
5. Deploy over HTTPS. The final assessed version must be pushed to main only after acceptance.
6. Leave at least one Workshop and one Competition open for demonstration.
7. Privately provide the live URL, repository URL, final commit ID and dedicated access for admin, both organizers and a participant. Credentials must never be committed to GitHub.

## 13. Legacy Task 1 records
1. Existing Task 1 Registration documents remain immutable and read-only.
2. They count as one occupied place and one confirmed allowance for their participant.
3. They prevent that participant from creating a second active Task 2 entry for the same event.
4. Legacy records are presented explicitly as legacy history. Missing team rosters/captains are not invented.
5. No live Atlas migration is permitted. Migration tooling must be idempotent and support --dry-run.

## 14. Out of scope
- Replacing the Task 1 authentication/session system.
- Replacing the Task 1 User or Event model wholesale.
- Rewriting Task 1 event scheduling, publication, festival configuration or unrelated organizer behavior.
- Fabricating teams or memberships for old Task 1 competition registrations.
- Storing email credentials, invitation raw tokens or passwords in source control.
