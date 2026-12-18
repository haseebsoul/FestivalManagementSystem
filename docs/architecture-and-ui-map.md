# Task 2 Architecture, UI Component & Motion Map

## 1. Installed Libraries (Already in frontend/package.json)
- **Icons:** @phosphor-icons/react (weight="duotone") — colorful two-tone icons matching Oat/Emerald/Coral tokens.
- **Animations & Micro-Interactions:** ramer-motion — spring hover lifts on cards, staggered section reveals, animated tabs/drawers, animated play/action triggers. Respect prefers-reduced-motion.
- **Vector Micro-Animations:** lottie-react — optional JSON animations in src/assets/ for play triggers, empty states, or confirmation badges.
- **Ephemeral Toasts:** sonner — immediate feedback only (registration confirmed, invite sent, withdrawal complete, API error). Never use toasts for persistent notices.

## 2. Backend Domain Map (Task 2 Additions)
Keep Task 1 auth, users, events, and festival settings intact. Add/extend:
- **Models:**
  - Entry: workshop (1 member) or competition (2–4 members), entryCode, division (captured from entrant/captain at submission), submittedAt, sequence, confirmedAt, status (confirmed, waiting, withdrawn, expired), original roster/captain snapshot.
  - Team: competitionId/eventCode, 
ame, captainId, cceptedMemberIds (2–4), locked (boolean).
  - Invitation: 	eamId, competitionId, senderId, ecipientEmail, ecipientId, status (pending, ccepted, declined, evoked, expired), timestamps.
  - Notification: ecipientId, eventCode, entryId/	eamId, ction, eason (optional), ead (boolean), createdAt.
- **Core Services:**
  - Priority queue ordering: Division B > Division A > Division C, then submittedAt, then monotonic sequence.
  - Global settlement after withdrawal: open events with vacancies ordered by **highest entry fee first**, tie-break ascending eventCode (text).
  - Festival clock advance: process every crossed closing time (expire pending invitations & waiting entries, unlock waiting teams, preserve confirmations).
- **Indexes & Concurrency:**
  - MongoDB transactions for entry submission, withdrawal, promotion, and clock advances.
  - Unique constraints preventing duplicate active entries per participant per event and duplicate pending invitations per team/recipient.

## 3. Frontend Route & Component Blueprint (Adjacent .jsx + .css)
- **Participant Views:**
  - Event card / details: live vacancies, queue size, personal allowance counter (X / 5 confirmed), status badge (confirmed / waiting / 
one).
  - Teams workspace: create named team by competition code, view captain + accepted roster (2–4), send/revoke email invites, accept/decline received invites, leave team / transfer captaincy when unlocked.
  - History & Notices: full entry audit trail + persistent MongoDB notification inbox with unread count and mark-as-read.
- **Organizer Views:**
  - Owned-events inspector: capacity, occupancy, vacancies, queue size, ordered waiting claims, rosters, and exact blocking member(s) for each blocked claim.
  - Withdrawal control requiring a mandatory reason.

## 4. UI Quality Rules
- Every .jsx has an adjacent .css file in the same folder.
- Use src/styles/design-system.css tokens (--oat-*, --emerald-*, --coral-*). Zero hardcoded hex colors in component CSS.
- All dates, deadlines, and timestamps render in Asia/Karachi (UTC+05:00) using JetBrains Mono.
- Zero horizontal overflow at 375px, 768px, 1280px, and 1440px.
