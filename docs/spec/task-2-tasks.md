# Task 2 Dependency-Ordered Tasks

Status values: [ ] pending, [x] completed as documented, [!] blocked/not run. A verification task is complete only when command output is recorded.

## Architecture and hygiene
- [x] Create Task 2 branch from approved main SHA 1e4ae14ddaff8df931ce27f12475eb99f9cb7ae9.
- [x] Normalize control characters in CLAUDE.md, AGENTS.md, architecture map and Unslop audit.
- [x] Add complete Task 2 specification, acceptance matrix, data model and API contract.
- [x] Record SMTP, migration, replica-set test and legacy-registration decisions.
- [x] Add Spec-Kit-style Task 2 plan and dependency-ordered tasks.
- [x] Commit architecture-only unit and inspect branch diff (8f073670ad2db106aa0856bc989ca1b4d395d005).
- [x] Clarify Task 2 exception to the original frontend-only constitution (separate documentation follow-up).
- [!] Local checkout, backend baseline tests and frontend build: not run because this session has no writable checkout; git clone failed resolving github.com.

## Unit 1 — Models and indexes
- [ ] Add schema validation tests for Entry, Team, Invitation and Notification.
- [ ] Add unique index tests: member/team/event, captain/event, pending invitation/team/recipient, active entry/member/event, notification change/recipient.
- [ ] Add idempotent migration dry-run and Atlas/production guard tests.
- [ ] Preserve legacy Registration as immutable read-only input.
- [ ] Commit models/indexes only after tests pass.

## Unit 2 — Transaction foundations
- [ ] Configure MongoMemoryReplSet and test harness.
- [ ] Add withTransaction helper and write-conflict retry strategy.
- [ ] Test last-seat concurrency, allowance concurrency and no-mutation errors.
- [ ] Commit transaction layer only after replica-set tests pass.

## Unit 3 — Teams
- [ ] Create competition team by event code; captain is an accepted member.
- [ ] Enforce one team/person/competition and unique team name within event.
- [ ] Implement leave and captain transfer while unlocked/open.
- [ ] Test roster size and membership race conditions.
- [ ] Commit Teams after tests pass.

## Unit 4 — Invitations
- [ ] Implement registered recipient lookup and hashed single-use token.
- [ ] Implement send, revoke, accept and decline permission checks.
- [ ] Expire the recipient's other pending invitations for the same competition when joining/forming a team.
- [ ] Add provider-neutral SMTP adapter and environment validation.
- [ ] Test delivery failure after commit and no-mutation invalid tokens.
- [ ] Commit Invitations after tests pass.

## Unit 5 — Roster locking and clock
- [ ] Lock roster/captaincy on Confirmed or Waiting.
- [ ] Unlock on withdrawal or waiting expiry.
- [ ] Add transactional clock processor for every crossed closing time.
- [ ] Expire pending invitations and waiting entries; preserve confirmations.
- [ ] Test using festival clock far from process wall clock.
- [ ] Commit clock/locking after tests pass.

## Unit 6 — Settlement and notices
- [ ] Implement per-event B/A/C and submittedAt/sequence queue.
- [ ] Retain temporarily blocked claims without priority reset.
- [ ] Implement global event fee-descending/code-ascending settlement.
- [ ] Preserve Entry ID and submission time on promotion.
- [ ] Create exactly one notice per change/recipient and persistent read state.
- [ ] Test withdrawal, expiry, promotion and settlement across multiple events.
- [ ] Commit settlement/notices after tests pass.

## Unit 7 — UI
- [ ] Add Task 2 API adapter using apiRequest().
- [ ] Add participant Teams, Invitations, History and Notifications pages with adjacent CSS.
- [ ] Add Organizer Event Entries inspector with adjacent CSS.
- [ ] Integrate links/actions in existing event and dashboard screens.
- [ ] Test direct links, refresh, role/owner restrictions and errors.
- [ ] Test screenshots and zero overflow at four widths.
- [ ] Commit UI only after build and browser checks.

## Final release gate
- [ ] Run complete backend test suite.
- [ ] Run frontend npm run build.
- [ ] Verify all 48 acceptance matrix rows.
- [ ] Verify protected files unchanged.
- [ ] Verify Task 1 behavior and production database untouched.
- [ ] Prepare final deployment and private access pack after owner approval.
