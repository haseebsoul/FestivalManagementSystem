# Design Decisions and Execution Record

## Product direction

- **Product:** The P27 University Technology Festival portal connects public event discovery with participant registration and the operations performed by organizers, administrators and judges.
- **Character:** collegiate, measured, rhythmic.
- **World:** pale oat paper, deep emerald stage material and restrained coral stage light.
- **Moments:** the folded ribbon sculpture in the hero; precise event-window and PKT status information in the product.
- **Signature:** a compact PKT time/window marker with a coral live indicator.

## Verified repository baseline

- Repository: `haseebsoul/FestivalManagementSystem`
- Branch: `refactor/festival-frontend`
- Base SHA: `e4f0f63c6028a100e5946ff86469ea4b4333ea1c`
- Frontend uses Vite `^8.4.4`, React `^19.3.1`, React DOM `^19.3.1`, and React Router `^8.5.5`. The build script is `vite build`.
- The branch has no `vite.config.js` and no checked-in `.github/workflows` directory in the inspected tree.
- The current `App.jsx` has route paths listed in `docs/spec/spec.md`.
- `main.jsx` imports `design-system.css`, `global.css`, then `pages.css`. It is protected and must stay unchanged. New design tokens will additionally load via `App.jsx` so new rules can override legacy page CSS.
- `pages.css` is present and must stay in the repository.

## Backend contract decisions

### Authentication: session + CSRF, not JWT

The current server creates an Express session with an HttpOnly cookie. The API client uses `credentials: "include"`, gets a CSRF token from `/auth/csrf-token`, and sends `X-CSRF-Token` for mutations. `AuthContext` exposes `user`, `loading`, `login`, `register`, `logout` and `refreshUser`. There is no frontend JWT/local-storage flow. The UI will use this contract exactly; it will not add a JWT layer.

### Festival duration: three days, not five

The Festival model stores only `firstFestivalDate`. The backend's festival logic treats the event as a three-consecutive-calendar-day festival (first day through first day plus two days), and existing project behavior/documentation describes it as a three-day festival. The five-day rail text in the new brief conflicts with that source of truth. Decision: show Day 01–Day 03 from the configured festival data. Do not invent Day 04 or Day 05.

### Date lock: server-owned and automatic

The backend locks dates automatically by setting `datesLockedAt` when the first event is published. Festival routes expose GET, PUT and forward-only clock PATCH; there is no manual lock endpoint and no unlock endpoint. Decision: display the authoritative read-only locked/editable state. Do not ship a lock toggle, typed LOCK confirmation or unlock control that cannot call a real API operation.

### Schedule conflicts: insufficient schedule data

The participant dashboard returns registration rows and registration `openingAt`/`closingAt` windows. It does not return workshop session start/end timestamps or schedule-conflict flags. Those timestamps are registration windows, not a verified event timetable. Decision: show registrations and their registration windows; state clearly that session-conflict information is not supplied. Do not show a calculated conflict count or a false all-clear.

### Judge capability: identity only

The only judge route is authenticated `GET /api/judge/me`, returning id, name, email and role. No evaluation queue, submission retrieval, scoring or feedback API exists. Decision: identity plus a pending-backend state only.

### Public event fields and featured events

The public event serializer returns id, code, title, description, format, capacity, fee, openingAt, closingAt and derived state. The public detail response additionally includes organizerName. It does not return cover-image URL, location, registrationCount, seats remaining, track/category, or actual session times. Decision: use local deterministic SVG/WebP covers, show only returned metadata, and omit seat/location/track/session claims.

The `/home` endpoint returns festival metadata, published event count and up to three upcoming deadlines; it does not return a featured-events collection. Decision: fetch the first page of the existing public event directory for event cards rather than treating deadline summaries as event-card records.

### Admin data

The admin user-list endpoint accepts search and role filters but has no pagination parameters. It returns the complete filtered list and total count. Decision: client-side pagination is allowed after loading the real list. Admin account creation supports Organizer and Judge only; no role-edit endpoint exists.

### Organizer event creation

Organizer routes support dashboard, event list/search, create, get one, update, publish and unpublish. New event editing is currently embedded inside `/organizer/events`; no separate `/organizer/events/new` route exists. Decision: keep the Create Event action inside Manage Events rather than invent a route.

### Festival clock and current time

The stored `festivalClockAt` is authoritative for event registration state. The browser's current clock is a separate device-time display. Decision: label the topbar/hero wall clock as live PKT and use returned festivalClockAt for registration status and schedule lifecycle. Do not silently substitute one for the other.

## Tooling and fallback record

### Spec Kit

- Read the current `github/spec-kit` README.
- Python 3.13.5 and uv 0.10.0 are present in the execution container.
- Attempted `uv tool install specify-cli`; installation failed because the execution container could not resolve `pypi.org`.
- The GitHub repository could not be cloned from the container because it could not resolve `github.com`.
- **Fallback used:** hand-authored equivalent constitution, specification, plan and task artifacts under `docs/spec/`, following the SDD artifact flow. The CLI was not installed or run.

### Unslop

- Read `heydamir/unslop` README, `skills/unslop/SKILL.md` and `references/signs.md` through GitHub.
- The skill is distributed for Claude Code, Codex and Google Antigravity; it is not an available callable review plugin in this runtime.
- **Fallback used:** apply the published audit signs and nine-pass checklist manually and record per-screen outcomes in `docs/unslop-audit.md`. Do not claim the skill executable ran.
- Credit retained here: Unslop by Damir Sokolovsky, CC BY 4.0 — https://github.com/heydamir/unslop

### Terminal, build and screenshots

- The execution container starts at `/`; it does not contain `D:\Projects\FestivalManagementSystem` or a checked-out project under `/mnt/data`.
- A direct Git clone failed due DNS resolution failure for `github.com`.
- The browser connector can read an already-open localhost preview tab at `http://localhost:4173/#schedule`, but it exposes no navigation/control or screenshot-capture action.
- A local tab exists for the deployed Vercel site. The local browser text indicates the API was unreachable in that preview at inspection time; this is not proof of a code defect or a successful API test.
- Playwright was not installed; `npx --no-install playwright --version` did not complete before timeout. No Chromium executable was detected by the shell probe.
- **Fallback available:** inspect the live preview through the browser connector for text/DOM-level observations and use GitHub/Vercel commit status after each commit. DOM overflow and screenshot checks remain unverified until a controllable local browser/terminal is available. Never mark those checks as passed without evidence.

### Dependencies and assets

- Current frontend dependencies do not include Fontsource, lucide-react, framer-motion, three, @react-three/fiber or @react-three/drei.
- No package installation or package-lock mutation was made because npm registry DNS is unavailable in the execution container.
- **Fallback chosen for implementation unless dependencies become installable:** authored inline SVG icons, CSS transform/opacity motion, and layered SVG ribbon Route C. Prefer a usable free/authorized Adobe Stock or Adobe Firefly asset if one can be retrieved and committed without unapproved paid usage.
- Existing local SVG assets are in `frontend/src/assets/`; existing asset README must be updated when the final set is complete.
- Raster asset transfer still needs a verified byte-download/commit path; do not claim raster assets were added until repository files exist.

## Initial phase record

- Phase: 0 — Recon and specification
- Status: repository audit completed; SDD artifacts authored by hand.
- Outstanding verification: local npm build, controlled Playwright screenshots at the four target widths, and DOM overflow checks.


## Phase 1 — Foundation implementation

- Added the Oat/Emerald/Coral token layer and loaded it from editable `App.jsx`; `main.jsx` remains unchanged.
- Added local UI primitives for icons, buttons, the brand logo, data/state surfaces, dialogs, reveal and marquee behavior.
- Added logo mark/full/oat-monochrome SVGs and `frontend/public/favicon.svg`.
- Fontsource npm packages were not installed because npm registry access is unavailable. A follow-up foundation patch bundles Anton, Manrope 400/500/600/700 and JetBrains Mono 400/500 webfont binaries locally under `frontend/src/assets/fonts/`, with upstream license notices. Design tokens now register these files using `font-display: swap`; no remote font request or package-lock change is needed.
- No Lucide, Framer Motion or Three.js packages were imported. The icon and motion fallbacks are local SVG/CSS.

## Phase 2 — Public shell and hero implementation

- Generated six Firefly concepts. Variation 5 was selected for the stronger folded ribbon silhouette, coral-lit interior and restrained studio shadow.
- Committed the selected Firefly export as `frontend/src/assets/festival/hero-ribbon.jpg`. The image is 62,592 bytes and remains below the 200 KB limit. The plugin delivered JPEG bytes; no WebP conversion facility was available, so the committed file keeps the correct `.jpg` extension rather than being mislabeled.
- Added `hero-ribbon.svg` as the local procedural fallback. The page uses the Firefly poster by default and switches to the local SVG when the image fails.
- The scene uses CSS pointer parallax and a slow transform animation. Live WebGL/Three.js was not used because its packages could not be installed without npm access.
- Mobile navigation implements a focus cycle, Escape handling, backdrop dismissal, body scroll lock and close on navigation selection.
- Visual screenshot review and four-width overflow checks remain blocked by the read-only browser connection. No screen is marked as Unslop PASS until rendered evidence is available.


## Landing-band data integrity correction

- The feature marquee now lists only returned programme formats (Workshop and Competition), publication/registration concepts and existing portal workspaces. Unsupported categories such as Hybrid, In person, Talks and Exhibitions are not presented as actual event taxonomy.
- The schedule LIVE marker follows the backend-simulated `festivalClockAt`, not the visitor's device date. The schedule rail retains Day 01–Day 03 labels even when a successful `/home` response has no configured first date.
- API offline detection checks network/transport failures as well as `navigator.onLine`.


## Phase 7 — Participant navigation inventory

- The original implementation used the shared role-aware DashboardLayout for Participant Dashboard/Profile navigation.
- The current source reconciliation adds `frontend/src/components/layout/ParticipantNavigation.jsx` and adjacent `.css`, then mounts that component only for the Participant role while preserving the shared shell and exact route destinations.


## Phase 8 — Integration

- Dashboard and public route modules are loaded with `React.lazy` and a lightweight accessible Suspense fallback. The four protected role route groups and their `ProtectedRoute` guards retain their existing paths and roles.
- The catch-all route now renders a standalone ribbon-led 404 page with a return-home action and a link to the public event directory.
- The existing `main.jsx` and legacy `pages.css` remain untouched. The new design system remains loaded through `App.jsx` after `App.css`.
- The FMS project uses the SVG ribbon fallback from the Adobe asset route. No WebGL library was added.
- Local production build, preview server, screenshot capture and viewport overflow checks could not be executed from this GitHub-only runtime. Vercel status is used as the deployment check and is not described as a local build.


## Dashboard content normalization

- The dashboard shell provides a shared `fms-dashboard-content` boundary around role page content where its layout renders children/outlet.
- The boundary normalizes page typography, form controls, focus treatment, text colors and tables using existing design tokens, without altering role API logic.
- Role data remains sourced from the pre-existing role endpoints and serializers. Unsupported session-conflict rows, fake registration counts and manual date-unlock behavior are not added by this styling layer.


## Phase 7 — Organizer policy decisions

- The service applies the Workshop limit to overlapping published registration windows, not a global count of two Workshops. The workspace meter shows current Open Workshop windows; candidate publication evaluates all existing time overlaps.
- Overlapping drafts remain saveable; publication is the gated action.
- Unpublish is disabled after the server-derived state becomes Open or Closed, matching the service's inability to withdraw publication after opening.
- The editor keeps its datetime-local values as YYYY-MM-DDTHH:mm; the backend parser treats this exact format as Asia/Karachi time.


## Phase 7 — Admin festival lock decision

- The backend exposes an automatic permanent `datesLocked` state after first event publication. No manual toggle or unlock endpoint exists; therefore the UI presents a read-only lock status and disables date edits when locked.
- The festival spans three consecutive dates. The last date is computed/displayed from the first date plus two days, not stored as an independently editable end date.
- Clock advancement is kept in a distinct PATCH action and sends the exact `newClock` field already accepted by the service.
- User pagination is client-side after the server's existing search and role filtering because the service has no page/limit parameters.


## Master prompt continuation — verified branch state and source reconciliation

- Current branch inspected: `refactor/festival-frontend`.
- Current base before this cleanup commit: `7c13dbd1f3d15d48d664b6f8dbdd53c961a1ce2c`.
- Existing commits already include the Phase 0 specification, Phase 1 foundation, Phases 2–5 public/auth/event work, Phase 6 dashboard shell, Phase 7 four role workspaces, and Phase 8 route integration.
- Source implementation gaps corrected in this continuation: ParticipantNavigation was a zero-byte placeholder despite being listed in the required component inventory; it is now a real component with adjacent CSS and is used by DashboardLayout. The sidebar gains a semantic coral indicator dot on hover/focus/active.
- The event-cover inventory had only six imported SVG files while the asset notes described eight. Two additional local 16:10 procedural SVG covers were added and EventCard now deterministically selects from all eight.
- The inspected source tree contained 73 zero-byte blobs. All unreferenced zero-byte legacy component/page stubs and empty keep files were removed. The ParticipantNavigation pair is now implemented, not deleted. No current non-empty source imports depended on the removed stubs.
- Spec Kit: hand-authored artifact fallback remains in use. The earlier CLI installation failed on registry/network resolution and was not run.
- Unslop: source-level checks are recorded manually. Its external skill repository was read previously; no executable plugin/CLI ran in this runtime.
- Hero: Adobe Firefly/Stock Route A remains the primary local hero poster (`hero-ribbon.jpg`, 62,592 bytes) with the layered SVG fallback (Route C). Three.js Route B was not installed because dependencies could not be fetched. The JPEG keeps its truthful extension.
- Environment verification remained constrained: no writable checkout of `D:\Projects\FestivalManagementSystem` is mounted in the execution container; GitHub/network DNS and npm registry were unavailable during prior probes; browser access is read-only and offers no navigation, resize, evaluation or screenshot action. Therefore local `npm run build`, `npm run preview`, measured DOM overflow and full-route screenshot checks remain unverified. Do not infer these from Vercel status.
- After this commit, verify the new head's Vercel status. A successful Vercel check is a deployment/build signal only; it does not replace the missing local viewport and screenshot evidence.
