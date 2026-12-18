# Unslop Visual Quality Checklist — Task 2

This is a verification checklist, not a declaration that screens have already passed. Mark an item complete only after inspecting rendered evidence at the target widths.

## Design direction
- Oat background and surfaces, deep Emerald structure, restrained Coral status/action emphasis.
- Existing Anton / Manrope / JetBrains Mono typography and local font assets.
- Preserve the festival ribbon identity; avoid generic SaaS dashboard patterns.
- Prefer clear data hierarchy over nested card stacks.
- Use tabular numerals for capacities, occupancy, vacancies, queues, allowances, dates and fees.
- Use subtle hairline borders and restrained radius/shadow hierarchy.
- Use Phosphor duotone icons consistently; no emoji as functional icons.
- Use precise action labels, concise empty states and explicit status language.

## Interaction and accessibility
- Focus-visible state on every interactive element.
- Minimum 44px touch targets where practical.
- Dialogs trap focus, close on Escape and return focus to trigger.
- Loading, empty, stale, offline and error states remain distinct.
- Toasts are ephemeral only; persistent notices are server-backed.
- Framer Motion respects prefers-reduced-motion and gates hover transforms to fine pointers.
- Avoid transition: all; transition only relevant properties.
- Keep event and notice status understandable without color alone.

## Task 2 specific screen checks
- Participant event detail: capacity, occupied places, vacancies, queue count, entry status and next valid action are consistent with API data.
- Team workspace: captain, accepted roster, outgoing invitations and incoming invitations are distinct.
- Invitation UI: only recipient sees accept/decline; only captain sees revoke; expired/revoked outcomes remain visible in history.
- Allowance meter uses confirmed entries only, including closed events; waiting entries do not consume allowance.
- Entry history preserves original entry ID, roster, captain, submission and confirmation timestamps.
- Notification inbox preserves unread/read state across refresh and sessions.
- Organizer inspector never shows another organizer's events; it displays every waiting claim and all member allowance blockers.
- Withdrawal action is available only while registration is open and asks for a reason from the event owner.

## Responsive and visual verification
- [ ] Participant Teams at 375px, 768px, 1280px and 1440px.
- [ ] Participant Invitations at all four widths.
- [ ] Participant History at all four widths.
- [ ] Participant Notifications at all four widths.
- [ ] Organizer Event Entries at all four widths.
- [ ] Event Directory and Event Details with new capacity/queue data at all four widths.
- [ ] Dashboard navigation and mobile drawer.
- [ ] Keyboard-only team, invitation, entry and notice flows.
- [ ] Contrast, focus, reduced-motion and touch target review.
- [ ] No page-level horizontal overflow at any required width.

## Audit status
No Task 2 UI implementation has been reviewed in a rendered browser at the time this checklist was authored. All responsive and visual items remain pending until actual screenshots/interactive evidence are available.
