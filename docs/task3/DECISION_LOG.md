# Decision Log — Task 3 (P27)

- **No new UI libraries**: Astryx, shadcn, Tremor and Magic UI are references
  only; nothing was installed. Existing design-system tokens and adjacent
  CSS conventions are used.
- **Voluntary refund cap**: 90% rounded half-up to whole PKR, capped at the
  verified total so tiny payments never refund more than was paid
  (e.g. 56 paisa verified → 56 paisa entitlement; 50 paisa → 0).
- **Repeat cancellation** returns the existing cancellation record as an
  idempotent success instead of an error; no side effects repeat.
- **Attendance opens at the exact registration-closing instant** (at
  `closingAt` registration is already Closed).
- **Organizer judge assignment** added (owning organizer, server-side
  ownership check); admin assignment retained and documented.
- **Preview privacy**: organizer pre-publication preview returns counts only.
- **Consecutive ranks**: exact total+Design ties are ordered by earlier entry
  submission and still receive distinct consecutive ranks (no duplicates).
- **Appeals per criterion**: unique index is
  `{eventId, entryId, criterion}`; production must drop the legacy
  `one_appeal_per_ranked_team_event` index (runbook).
- **Venue seats from admitted entries**: Workshop 1/admitted entrant,
  Competition 4/admitted team. Confirmation/promotion also check allocated
  venue seats so later admissions cannot overflow the venue; a venue-full
  applicant waitlists like an event-full applicant.
- **Seed script is create-missing-only**: dry-run by default, `--apply` +
  `SEED_CONFIRM=yes` to write, never updates/deletes, passwords from env.
- **Waiting-list interpretation**: with a vacancy, a schedule-conflicted or
  allowance-blocked applicant is rejected rather than waitlisted (existing
  documented behavior); when the event/venue is full they may waitlist.
- **Publication notifications** go to members of qualified (ranked) entries.
