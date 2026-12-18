# Frontend Rebuild Tasks

Status key: `[x]` completed, `[ ]` pending, `[!]` blocked by environment and requiring an owner-side verification step.

## Phase 0 — Recon and specification

- [x] Confirm repository, branch and base commit.
- [x] Enumerate the complete repository tree and current frontend structure.
- [x] Read api.js, AuthContext, ProtectedRoute, App, main and every current routed page.
- [x] Inspect backend route contracts, relevant serializers and validators without modifying backend.
- [x] Read current Spec Kit instructions.
- [x] Read Unslop SKILL.md and signs.md.
- [x] Record API/backend discrepancies and environment constraints.
- [x] Write constitution.md, spec.md, plan.md and tasks.md.
- [x] Write design-decisions.md and initialize unslop-audit.md.
- [!] Run `npm run build` in the checked-out project — no writable checkout/terminal access.
- [!] Capture Phase 0 screenshots and responsive overflow evidence — browser connector is read-only.
- [x] Verify Vercel status for the Phase 0 commit (success).

## Phase 1 — Foundation

- [x] Create final design-system tokens and load from App.jsx after legacy styles.
- [x] Keep pages.css and main.jsx unchanged (protected hashes rechecked).
- [x] Self-host Anton, Manrope 400/500/600/700 and JetBrains Mono 400/500 via local Fontsource webfont binaries and `@font-face`; package-lock remains unchanged.
- [x] Build Logo and export mark/full/mono SVG plus favicon.
- [x] Build Button, PktTime, StatusBadge, StateBanner, Skeleton, WarningCallout and ConfirmDialog.
- [x] Build StatBlock, SectionHeader, DataTable, FormField, Reveal and Marquee.
- [x] Scope all new rules under fms-prefixed roots.
- [!] Verify focus states, contrast, reduced motion and responsive UI in a controllable browser.
- [!] Build, screenshot and audit before commit — local execution/screenshot tooling unavailable.

## Phase 2 — Public shell and hero

- [x] Rebuild PublicLayout with six anchor/navigation destinations.
- [x] Implement authenticated nav actions via useAuth.
- [x] Implement accessible mobile drawer with Escape, focus containment and scroll lock.
- [x] Build footer and the author credit.
- [x] Produce Firefly ribbon poster and local SVG fallback; Three.js unavailable.
- [x] Build hero headline, actions and separate live PKT wall clock.
- [!] Build, screenshot and audit before commit — visual/browser verification unavailable.

## Phase 3 — Landing bands 2–7

- [x] Build four-role How It Works tabs and honest previews.
- [x] Build six real feature descriptions and two marquees.
- [x] Build featured events from the actual event API.
- [x] Build configured three-day schedule representation without inventing session slots.
- [x] Build signed-out/signed-in judge identity states and pending evaluation roadmap.
- [x] Build closing CTA and footer links/contact logic.
- [!] Build, screenshot and audit after each two-band group — local build/browser verification unavailable.

## Phase 4 — Events pages

- [x] Build event card and deterministic local cover selector.
- [x] Implement search, format/state filter, sort, pagination and query-string sync.
- [x] Implement event detail page and real registration action.
- [x] Implement loading/empty/error/offline/not-found states.
- [!] Build, screenshot and audit before commit — local build and controllable browser unavailable.

## Phase 5 — Authentication

- [x] Implement split Login layout and role navigation intent.
- [x] Preserve useAuth login/session flow and server role authority.
- [x] Implement Registration with the exact five-field API payload.
- [x] Add client-side validation, password confirmation and strength feedback.
- [x] Add accessible field/error/live-region semantics.
- [!] Build, screenshot and audit before commit — local build and controllable browser unavailable.

## Phase 6 — Dashboard shell

- [ ] Implement desktop sidebar, role identity, nav and logout.
- [ ] Implement mobile/tablet drawer with focus, Escape, scroll and route-change behavior.
- [ ] Implement topbar and live PKT device clock.
- [!] Build, screenshot and audit before commit — local build and controllable browser unavailable.

## Phase 7 — Workspaces

### Participant
- [ ] Rebuild dashboard from returned registration rows and counts.
- [ ] Do not claim conflict detection when API has no schedule/conflict fields.
- [ ] Rebuild profile editor using name/university only.
- [ ] Add adjacent CSS for ParticipantNavigation if it is used.
- [!] Build, screenshot and audit before commit — local build and controllable browser unavailable.

### Organizer
- [ ] Rebuild dashboard from real summary/events.
- [ ] Derive overlapping workshop windows from real published rows and the authoritative festival clock.
- [ ] Rebuild manage-events table/search/actions.
- [ ] Rebuild editor with exact create/update payloads and PKT fields.
- [ ] Keep server as final workshop-window rule authority.
- [!] Build, screenshot and audit before commit — local build and controllable browser unavailable.

### Admin
- [ ] Rebuild dashboard from real KPI structures.
- [ ] Rebuild user directory with search/role and client-side pagination.
- [ ] Create Organizer/Judge form only, following existing API limits.
- [ ] Rebuild festival configuration and forward-only clock.
- [ ] Display automatic date lock as read-only status; do not render a fabricated toggle/unlock action.
- [!] Build, screenshot and audit before commit — local build and controllable browser unavailable.

### Judge
- [ ] Rebuild identity panel from /judge/me.
- [ ] Show evaluation/scoring/feedback as pending-backend only.
- [!] Build, screenshot and audit before commit — local build and controllable browser unavailable.

## Phase 8 — Integration and polish

- [ ] Apply route-level lazy loading without changing route semantics.
- [ ] Build NotFound page and catch-all route.
- [ ] Remove broken imports and dead code where safe.
- [ ] Update assets README with every file, byte size and purpose.
- [ ] Confirm no remote image/font references remain.
- [ ] Confirm pages.css, main.jsx, AuthContext, ProtectedRoute, api.js and backend are unchanged.
- [ ] Run full production build and Vite preview.
- [ ] Capture all routes at 375/768/1280/1440.
- [ ] Run overflow checks, keyboard checks, reduced-motion checks and final Unslop audit.
- [ ] Verify Vercel deployment status and record remaining owner-side steps.


## Phase 8 integration record
- [x] Lazy-load all public/auth/dashboard page modules at the route boundary.
- [x] Preserve the role-protected route groups and exact existing route paths.
- [x] Replace the catch-all with the local ribbon 404 page.
- [x] Preserve `main.jsx`, `pages.css`, AuthContext, ProtectedRoute, API service and backend.
- [!] Final Vite production build and preview — not runnable without a repository checkout/terminal in this session.
- [!] Full-route screenshots, DOM overflow checks and interactive keyboard audits — require a controllable local browser unavailable in this session.


## Phase 7 — Workspace shell integration
- [x] Apply a shared token-driven content boundary to participant, organizer, admin and judge workspace content.
- [x] Normalize headings, text, inputs, selects, textareas, tables and focus treatment without changing protected API/auth/backend files.
- [!] Page-by-page visual and interaction review remains pending until the owner-side preview can be controlled at 375/768/1280/1440.
