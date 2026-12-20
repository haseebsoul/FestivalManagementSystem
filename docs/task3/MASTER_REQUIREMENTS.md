# Master Requirements — CSC336 Final Task 3 (P27)

Authoritative specification summary (Master Project Directive, Modules A–N).
Compliance status per criterion: see `ACCEPTANCE_MATRIX.md`.

1. **Money/refunds** — Integer paisa internally. Voluntary withdrawal refund =
   90% of verified payments, rounded half-up to whole PKR, capped at verified
   total. Organizer/admin withdrawal and event cancellation = 100% verified.
2. **Cancellation** — Allowed until attendance opens; irreversible; releases
   venue/judges, withdraws entries, ends invitations, public record, voids
   unpaid/pending, notifies entrants; refund 100% verified including previously
   withdrawn entries, replacing prior entitlement minus installments paid;
   pending-at-cancellation not refunded; repeat cancellation idempotent.
3. **Evaluation drafts** — Draft saving and submission both require finalized
   attendance and qualification (captain + ≥75% roster present, only fully
   settled entries present).
4. **Preview privacy** — Organizer pre-publication preview exposes counts only,
   never unpublished scores; unpublished evaluations are private to their
   author judge.
5. **Publication lock** — Evaluation editing locked after publication;
   submitted versions preserved with author + festival time; an unfinished
   revision never replaces the last submission.
6. **Public results** — Historical publication versions accessible with a
   version selector; averages/rank/score visible; eligible members notified
   on publication.
7. **Audit** — Allocations, schedule changes, payments, refunds,
   cancellations, appeal rulings, attendance and withdrawals audited with
   event, action, actor (automated = "System"), festival time, before/after;
   append-only.
8. **Financial reports** — Joint organizer+event filtering; entry counts by
   status; verified receipts; refunds paid/outstanding; net retained =
   verified − refunds paid; pending/rejected never counted; admin history
   lookup by entry ID and by payment reference (API + UI).
9. **Judge assignment** — Owning organizer selects exactly 3 distinct judges
   for own scheduled Competition (admin path retained); overlap conflicts
   enforced; assignment locks per evaluation-submission rules.
10. **Appeals** — Captain challenges one criterion; one appeal per criterion
    per competition; written grounds mandatory; window = first publication +
    exactly 24 festival hours, closing instant excluded; later publication
    does not restart; on-time appeals actionable after close; admin rules
    once with reasons; stale ranking requires refresh; accepted appeal
    replaces the disputed average with a different certified whole 0–100,
    preserves judge records and prior rulings, publishes one new ranking,
    notifies appellant + members whose rank/displayed score changes;
    rejected = ranking unchanged + notify.
11. **Ranking** — Weights Design 45 / Execution 35 / Impact 20 on unrounded
    criterion averages; order by unrounded total desc, then unrounded Design
    average, then earlier entry submission; consecutive ranks from 1, no
    duplicate rank numbers; display 2dp half-up; decisions on unrounded.
12. **Venues/capacity** — Unique code DB-enforced; Workshop 1 seat per
    admitted entrant; Competition 4 seats per admitted team (admitted, not
    enrollment capacity); capacity reduction preserves allocations and
    rejects violations.
13. **Scheduling** — 09:00–18:00 PKT, hour/half-hour, positive duration,
    move allowed, never revert to unscheduled, half-open back-to-back OK,
    venue/participant/judge overlap rejected, rejected reschedule leaves
    original unchanged, conflict response identifies affected records
    without exposing another event's private roster, first allocation and
    moves notify confirmed participants, organizer can retrieve current
    allocation, stale version rejected even if slot free, concurrent
    conflicting reservations: exactly one wins. PKT consistently.
14. **Payments** — Full outstanding balance only; zero-charge settles
    immediately; one pending per entry; references globally unique after
    trim+case normalization and stay reserved after rejection; replacement
    needs a new reference; settled rejects more; statement access for every
    submitted roster member including after withdrawal; later registration
    gets a separate statement.
15. **Waiting list** — Roster conflict prevents confirmation but can waitlist
    when full; settlement order open events fee desc, code asc; division
    B>A>C; queue order preserved; allowance 5 entries/member counting awarded
    immediately; skipped claims keep position; no incompatible schedule
    admission.
16. **Attendance** — Opens after registration closes via festival clock for a
    scheduled event; locks venue/session/roster; all members marked before
    finalize; only fully settled present; explicit finalize; immutable
    after; participant visibility.
17. **Security/privacy** — No IDOR, role escalation or cross-event leakage;
    judge-only-assigned; organizer-only-own; no unpublished public scores;
    safe errors; CORS/cookie config documented; no secrets in git.
18. **Frontend** — Every role workflow real-API with
    loading/empty/validation/error/success states, permission-aware,
    responsive 375/768/1280/1440 with no page overflow. No new UI libraries
    (Astryx/shadcn/Tremor/Magic UI are references only).
