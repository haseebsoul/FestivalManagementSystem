# Frontend Rebuild Plan

## Execution baseline

- Repository: `haseebsoul/FestivalManagementSystem`
- Branch: `refactor/festival-frontend`
- Starting commit: `e4f0f63c6028a100e5946ff86469ea4b4333ea1c`
- Application directory: `frontend/`
- Build command: `npm run build` from `frontend/`
- Preview command: `npm run preview -- --host 0.0.0.0` from `frontend/`; the Vite default preview port is 4173 unless occupied.
- Package manager: npm; retain consistency with `frontend/package-lock.json`.

## Phase 0 — Recon and specification

1. Read the protected integration files and every current routed page.
2. Inspect the actual backend routes, serializers and validators to map existing behavior.
3. Read the Spec Kit and Unslop references.
4. Record product direction, contract conflicts and execution-environment limits.
5. Create constitution, specification, plan, tasks, design decisions and initial audit artifacts.
6. Commit the artifacts as one documentation-only change.

## Phase 1 — Foundation

1. Add the token system in `src/styles/design-system.css`.
2. Ensure it loads after legacy styles through `App.jsx`; do not alter `main.jsx`.
3. Remove remote font loading from editable global styles; use local Fontsource packages only after package-lock can be installed/regenerated, otherwise document the nearest available fallback.
4. Build the reusable UI kit with adjacent CSS files.
5. Create consistent SVG brand files and accessible logo component.
6. Build shared PKT, state, banner, skeleton, warning, dialog, stat, section, table, form, reveal and marquee primitives.
7. Verify all imports and protected-file hashes.

## Phase 2 — Public shell and hero

1. Rebuild PublicLayout, responsive pill navigation, drawer and footer.
2. Use the logo consistently.
3. Attempt the preferred Adobe imagery route when a usable free/authorized asset is available; otherwise implement a layered SVG ribbon (Route C). Three.js must not be imported unless the dependency can be installed and locked.
4. Build the first hero band, including its responsive load sequence and reduced-motion behavior.
5. Verify keyboard behavior, anchors and authenticated navigation.

## Phase 3 — Landing bands 2–7

1. Build How It Works role selector and honest role steps.
2. Build evidence-backed feature band and reduced-motion-aware marquees.
3. Build featured events using the real public event API.
4. Build the configured three-day festival rail and accurate registration-window representation.
5. Build judge identity/pending-backend panel.
6. Build closing CTA and footer contact/time details only when backed by project data.
7. Commit in the specified two-band groups after verification.

## Phase 4 — Events pages

1. Build reusable event card and deterministic local cover mapping.
2. Build search, supported filters, sort, URL state and pagination.
3. Build event details and participant registration states.
4. Handle API/network/not-found states without hiding public chrome.

## Phase 5 — Authentication

1. Rebuild Login and Registration in the shared split layout.
2. Use existing AuthContext session and CSRF methods.
3. Preserve exact payload fields and server-side role authority.
4. Add accessible field errors, password visibility and client-only confirmation/strength feedback.

## Phase 6 — Dashboard shell

1. Build responsive animated sidebar, topbar and live PKT clock.
2. Keep logout routed through AuthContext.
3. Implement role navigation from actual route paths.
4. Add mobile focus trap, Escape behavior, scroll lock and route-change close.

## Phase 7 — Workspaces

1. Participant dashboard and profile.
2. Organizer dashboard, event table and editor.
3. Admin dashboard, users and festival config.
4. Judge identity and pending-backend workspace.
5. Every metric/date/state is sourced from API or deterministic derivation.

## Phase 8 — Integration and polish

1. Integrate lazy route imports where appropriate.
2. Verify catch-all NotFound, links, imports and assets.
3. Confirm `pages.css` and all protected files are unchanged.
4. Update the asset manifest and Unslop audit.
5. Build, preview, screenshot and overflow-test every route and target width.
6. Commit the integration/audit result and inspect Vercel status.

## Verification protocol

For each code phase, use the strongest available path:
1. Local `npm run build`.
2. Local preview and Playwright screenshots at 375/768/1280/1440.
3. Browser preview if a local Chromium install is unavailable.
4. DOM overflow script if screenshots are unavailable.
5. If the workspace or browser cannot be controlled, explicitly record the unverified checks; never convert unavailable evidence into a pass.

## Rollback and scope

- Do not reset or force-push the work branch.
- Use one logical commit per phase.
- If the build fails after a phase, fix the defect in a follow-up commit before proceeding.
- Never bypass protected-file restrictions to make a build pass.
