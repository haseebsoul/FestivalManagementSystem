# Task 2 — 4-Part Verification & Critic Loop (CSC336 / P27)

## 1. Context
- Branch: eature/task-2-registration-workflow (main stays at 1e4ae14 until final merge).
- Protected files (never edit): AuthContext.jsx, ProtectedRoute.jsx, main.jsx, pi.js.
- Never run migrations against live Atlas. Never commit credentials or .env.

## 2. Execution Protocol
For every batch (Backend Batch 1 audit, then Frontend Batch 2 UI):
1. Read AGENTS.md, CLAUDE.md, docs/spec/task-2-spec.md, docs/spec/task-2-acceptance-matrix.md, and docs/unslop-audit.md.
2. Inspect the actual files on the branch via GitHub API before editing.
3. Commit in logical units and report exact commit hashes and file paths.

## 3. Built-In Critic (Check Every Item 1–12 & List Defects)
- [ ] 1. Workshops = individual; competitions = named teams (2–4 accepted members, captain included).
- [ ] 2. Max 5 confirmed entries per participant across festival (including closed events). Waiting = 0 allowance.
- [ ] 3. One team per person per competition; teams identifiable by competition code with captain, roster, invites, status.
- [ ] 4. Captain-only invite/revoke by email; recipient-only accept/decline; hashed single-use token; no duplicate pending invites.
- [ ] 5. Joining/forming a team expires participant's other pending invites for that competition; sent vs received history retained.
- [ ] 6. Confirmation or waiting list locks roster & captaincy and expires team's outstanding invites; withdrawal unlocks team.
- [ ] 7. Priority queue: Division B > A > C (entrant/captain at submission), then submission time + monotonic sequence for same-minute ties.
- [ ] 8. Blocked claims retain position; eligible waiting precedes new applicants; no vacant place while an eligible claim exists.
- [ ] 9. Settlement after withdrawal: open events only, highest entry fee first, tie-break ascending event code (text).
- [ ] 10. Withdrawal before close (entrant, recorded captain, or owner with mandatory reason); repeat withdrawal = no-op.
- [ ] 11. Festival clock (Asia/Karachi PKT only): advancing across closing times sweeps EVERY crossed close (expire invites/waiting, unlock waiting teams, keep confirmations).
- [ ] 12. Persistent MongoDB notices (1 dated notice per recipient per change; 0 on rejected/repeated actions; persistent read state & unread counts).

## 4. Exit Condition (Loop Until ALL Pass)
- Score 12/12 on the Built-In Critic with zero open defects.
- Report 
ot run honestly for any check without actual command output.
- Stop only when Batch 2 UI is committed on eature/task-2-registration-workflow and ready for local 
pm test + cd frontend && npm run build.
