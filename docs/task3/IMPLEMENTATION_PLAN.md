# Implementation Plan — Task 3 (P27)

Status: implemented locally on top of commit `0f6b9ac`, uncommitted.
Push/deploy/production-data steps are BLOCKED pending account access
(see `DEPLOYMENT_RUNBOOK.md` and `PROJECT_STATUS.md`).

## Phases
0. Foundation/regression: auth, sessions+CSRF, festival clock, transactions.
1. Venues + scheduling (PKT windows, conflicts, optimistic versions,
   idempotency, admitted-seat capacity).
2. Invoicing + simulated payments (integer paisa, early-bird, references).
3. Waiting-list settlement + refunds (whole-PKR voluntary rounding,
   installments, refund-due list).
4. Attendance + qualification (roster lock, captain+75%).
5. Judge assignment (organizer + admin) + event cancellation.
6. Evaluation drafts/submissions, ranking (consecutive ranks), publication
   versions + historical public results.
7. Appeals per criterion, audit coverage, financial reports + history lookup.
8. Concurrency/idempotency regression, seed readiness script, docs, handoff
   patch/zip.

## Remaining (manual, approval-gated)
- Commit + push (needs `haseebsoul` GitHub access).
- Confirm Vercel/Render deploy branches and env vars in dashboards.
- Drop legacy appeal unique index in production DB (see runbook).
- Deploy backend + frontend; seed venues/accounts; clean live test data.
- Live end-to-end workflow verification with assessment accounts.
