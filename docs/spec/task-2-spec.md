# Task 2 Specification — Entries, Teams, Waiting List & Notices (P27)
- **Workshops:** Individual entries. **Competitions:** Named teams of 2–4 accepted members (captain included).
- **Allowance:** Max 5 confirmed entries per participant across the festival (including closed events). Waiting consumes 0 allowance.
- **Priority Queue:** Within each event: Division B > Division A > Division C, then earlier submission time (stable sequence for same-minute ties). Blocked claims retain position.
- **Settlement:** After withdrawal, settle eligible waiting claims across open events by highest entry fee first, tie-break by ascending event code (text).
- **Invitations:** Captain invites/revokes by email; recipient accepts/declines. Joining/forming a team expires other pending invitations for that competition.
- **Roster Locking:** Confirmation or waiting-list placement locks roster/captaincy and expires outstanding invitations. Withdrawal unlocks the team; only confirmed entries release place and allowance.
- **Notices:** Dated, persistent MongoDB notices per recipient for decisions, promotions, withdrawals (with reason for owner), waiting-list expiry, invitations/revocations/acceptances/refusals. Persistent read status & unread counts across sessions.
- **Festival Clock:** Governs all activity; advancing across closing times expires waiting entries & invitations, unlocks waiting teams, preserves confirmations.
- **Audit History:** Retains entry ID, event code, original roster/captain, submission time, confirmation time, and status. Promotion preserves original ID and submission time.
