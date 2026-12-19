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
- [x] Owner-local verification subsequently completed: backend `npm ci` and `npm test` pass (13/13) on `ae6963e`; frontend `npm ci` and `npm run build` pass after `8483c3f`. Frontend Vitest has no test files; details and Vercel result are recorded in `docs/task-2-critic-loop.md`.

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
- [x] Run complete backend test suite — 13/13 current backend tests passed on `ae6963e`; backend source unchanged in `8483c3f`.
- [x] Run frontend `npm run build` — passed after the CSS correction on `8483c3f`.
- [ ] Verify all 48 acceptance matrix rows.
- [x] Verify protected files unchanged — their recorded hashes remain unchanged; `8483c3f` changes only `ParticipantNavigation.css`.
- [ ] Verify Task 1 behavior and production database untouched.
- [ ] Prepare final deployment and private access pack after owner approval.

## C7-C9 API verification record

**Recorded:** 2026-12-18 20:25:25 -08:00

### Automated regression acceptance

- Backend Node TAP: 10 suites, 45 tests, 45 passed, 0 failed, 0 cancelled and 0 skipped.
- Frontend Vitest: 6 test files and 30 passing tests.
- Frontend production build: passed. Vite production build completed successfully; 5183 modules transformed.

### API coverage and maintenance

- C7 covers authentication/session security, authorization and resource ownership, core admin/organizer/participant APIs, and Task 2 participant/organizer workflows.
- C8 updates Mongoose update options to `returnDocument: 'after'` and uses the named Express `rateLimit` export.
- The detailed C7-C9 verification evidence is recorded in `docs/verification/c7-c9-verification.md`.

### Manual acceptance still outstanding

- Role-specific direct-route access, refresh behavior and session lifecycle.
- Organizer-to-organizer resource isolation and organizer entry inspection.
- Participant Workshop and Competition flows.
- Team creation, invitation acceptance/rejection, entry history and notifications.
- Keyboard navigation, focus handling, dialog behavior, screen-reader announcements and reduced-motion behavior.
- Browser console/network inspection and responsive checks at 375, 768, 1280 and 1440 pixels.
- Live HTTPS and private assessment access.

Automated API tests and a frontend production build are necessary quality gates but do not establish that these manual acceptance checks have passed.
