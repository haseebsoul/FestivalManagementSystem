# Unslop Audit — Festival Management System

Source checklist: [heydamir/unslop](https://github.com/heydamir/unslop), by Damir Sokolovsky, CC BY 4.0.  
Read during Phase 0: `skills/unslop/SKILL.md` and `skills/unslop/references/signs.md`.

## Direction

- Product: the P27 festival portal for public visitors and four authenticated roles.
- Character: collegiate, measured, rhythmic.
- World: oat paper, emerald stage material and restrained coral light.
- Moments: the folded ribbon hero and precise PKT registration-window data.
- Signature: a clear PKT window/status marker with a coral live indicator.

## Audit protocol

For every screen, perform the nine passes in order: spacing, color, icons, copy, type, layout, details, visuals and motion. Then check responsive behavior, keyboard use, contrast, reduced motion and data honesty. A screen is marked PASS only after the rebuilt screen has been rendered and reviewed. Phase 0 does not mark any redesigned screen as passed.

Status meanings:
- `PENDING`: screen not rebuilt or not yet visually verified.
- `PASS`: all checks have been run and evidence exists.
- `BLOCKED`: tool/environment prevents a required verification. The remaining checks must not be represented as passed.

## Screen checks

### Public shell and navigation
- [ ] PENDING — Spacing: header and footer align to the 4px grid; nav density and gutters are consistent.
- [ ] PENDING — Color: oat/emerald surfaces remain neutral and coral is limited to meaningful actions/live state.
- [ ] PENDING — Icons: one line-icon treatment; no emoji or mixed icon sizes.
- [ ] PENDING — Copy: link labels describe destinations; no generic/hype copy or trailing punctuation on controls.
- [ ] PENDING — Type: sentence-case UI labels and consistent display/body/mono families.
- [ ] PENDING — Layout: desktop pill nav and mobile drawer preserve reading order and focus.
- [ ] PENDING — Details: active-link, hover, focus, disabled and signed-in states are distinguishable.
- [ ] PENDING — Visuals: logo assets are consistent in header, footer and dashboard.
- [ ] PENDING — Motion: scroll surface, drawer and active indicator honor reduced motion.

### Landing page — all seven bands
- [ ] PENDING — Spacing: bands use consistent vertical rhythm and responsive gutters.
- [ ] PENDING — Color: alternating oat/emerald areas retain the 60/30/10 balance.
- [ ] PENDING — Icons: consistent line icons; no decorative emoji.
- [ ] PENDING — Copy: claims describe only verified portal behavior.
- [ ] PENDING — Type: Anton headlines, Manrope body and JetBrains Mono metadata where self-hosted assets are available.
- [ ] PENDING — Layout: hero is asymmetrical; remaining bands vary density without repetitive card grids.
- [ ] PENDING — Details: tabs, event states, registration windows and links are keyboard operable.
- [ ] PENDING — Visuals: ribbon is a deliberate sculpture; event illustrations are local and deterministic.
- [ ] PENDING — Motion: reveal, ribbon and marquees stop/settle under reduced motion.

### Events directory
- [ ] PENDING — Spacing: filters, result list and pagination share the grid.
- [ ] PENDING — Color: status state is distinct without using coral for non-semantic decoration.
- [ ] PENDING — Icons: search/controls use the same line icon style.
- [ ] PENDING — Copy: empty/error/offline text explains the next useful action.
- [ ] PENDING — Type: price/date/count formats are consistent and tabular.
- [ ] PENDING — Layout: result grid collapses without page-level horizontal overflow.
- [ ] PENDING — Details: URL query state, disabled pagination and clear filters work.
- [ ] PENDING — Visuals: covers use local assets only; no false venue/seats fields.
- [ ] PENDING — Motion: filter and loading transitions respect reduced motion.

### Event details
- [ ] PENDING — Spacing: event brief and registration rail have clear hierarchy.
- [ ] PENDING — Color: open/closed/upcoming/success/error states use semantic tokens.
- [ ] PENDING — Icons: consistent line icons only.
- [ ] PENDING — Copy: labels distinguish registration windows from session timetable.
- [ ] PENDING — Type: PKT metadata is consistently monospace.
- [ ] PENDING — Layout: cover, summary and action fit all target widths.
- [ ] PENDING — Details: signed-out, wrong-role, open, closed, full-response and not-found states are covered.
- [ ] PENDING — Visuals: deterministic local cover art; no hotlinks.
- [ ] PENDING — Motion: register/loading feedback does not shift surrounding layout.

### Login
- [ ] PENDING — Spacing: form column has consistent spacing and 420px maximum width.
- [ ] PENDING — Color: coral is reserved for primary submit and errors.
- [ ] PENDING — Icons: password visibility and errors use line icons.
- [ ] PENDING — Copy: role selector describes routing intent, not permission.
- [ ] PENDING — Type: display title and form labels are legible.
- [ ] PENDING — Layout: split panel becomes a compact mobile header.
- [ ] PENDING — Details: credentials, autocomplete, error associations and loading are complete.
- [ ] PENDING — Visuals: brand/ribbon use the same local assets.
- [ ] PENDING — Motion: focus/submit transitions are short and reduced-motion safe.

### Registration
- [ ] PENDING — Spacing: field groups and form actions follow a clear vertical rhythm.
- [ ] PENDING — Color: strength/success use emerald; errors use coral.
- [ ] PENDING — Icons: errors and password visibility use the common icon style.
- [ ] PENDING — Copy: fields map exactly to the participant registration payload.
- [ ] PENDING — Type: labels, hints and errors have readable hierarchy.
- [ ] PENDING — Layout: fields fit the split layout and mobile width.
- [ ] PENDING — Details: validation includes server rules and confirmation match.
- [ ] PENDING — Visuals: split layout reuses the same logo and ribbon treatment.
- [ ] PENDING — Motion: success and validation states avoid layout jumps.

### Participant dashboard and profile
- [ ] PENDING — Spacing: activity list and profile editor are grouped without card-in-card nesting.
- [ ] PENDING — Color: state and validation colors are semantic.
- [ ] PENDING — Icons: navigation and form icons use one line set.
- [ ] PENDING — Copy: unavailable conflict/session data is named plainly.
- [ ] PENDING — Type: registration times and counts use consistent mono formatting.
- [ ] PENDING — Layout: dashboard and profile work at all target widths.
- [ ] PENDING — Details: save, error, empty, loading and unsaved-change states work.
- [ ] PENDING — Visuals: activity rows represent real registrations only.
- [ ] PENDING — Motion: save/menu/row motion respects reduced motion.

### Organizer dashboard, management and editor
- [ ] PENDING — Spacing: KPI strip, portfolio table and editor fields align consistently.
- [ ] PENDING — Color: the two-overlapping-workshops rule warning is the only persistent business-rule coral callout.
- [ ] PENDING — Icons: publish/edit/create actions use consistent icons.
- [ ] PENDING — Copy: server remains final authority for the workshop limit.
- [ ] PENDING — Type: registration windows, capacity, fee and registration count are consistent.
- [ ] PENDING — Layout: table and editor are usable on narrow screens.
- [ ] PENDING — Details: create/edit/publish/unpublish states reflect real API outcomes.
- [ ] PENDING — Visuals: portfolio shows only organizer-owned server rows.
- [ ] PENDING — Motion: drawer/editor/status transitions avoid layout animation.

### Admin dashboard, users and festival
- [ ] PENDING — Spacing: KPI sections, table and configuration form have clear hierarchy.
- [ ] PENDING — Color: role/status colors are restrained and semantically grounded.
- [ ] PENDING — Icons: lock/status/table icons are consistent.
- [ ] PENDING — Copy: date lock is described as automatic and permanent after first publication.
- [ ] PENDING — Type: IDs/counts/dates use tabular mono values.
- [ ] PENDING — Layout: dashboard, user table and festival form remain responsive.
- [ ] PENDING — Details: role filters, client pagination, forward-only clock and errors work.
- [ ] PENDING — Visuals: no fake activity, no unsourced KPI or timeline.
- [ ] PENDING — Motion: confirmation/dialog feedback honors reduced motion.

### Judge workspace
- [ ] PENDING — Spacing: identity and pending capability areas are visually separated.
- [ ] PENDING — Color: muted pending state; no fake success or score colors.
- [ ] PENDING — Icons: one line-icon family.
- [ ] PENDING — Copy: identity verification and unavailable evaluation queue are explicit.
- [ ] PENDING — Type: identity values are readable and consistent.
- [ ] PENDING — Layout: identity and pending areas fit mobile and desktop.
- [ ] PENDING — Details: loading, error and authenticated identity states work.
- [ ] PENDING — Visuals: no fabricated submissions or scores.
- [ ] PENDING — Motion: loading feedback stops under reduced motion.

### Not found
- [ ] PENDING — Spacing: 404 composition uses the same site gutters.
- [ ] PENDING — Color: uses project tokens only.
- [ ] PENDING — Icons: line icon only or none.
- [ ] PENDING — Copy: concise and specific to the programme.
- [ ] PENDING — Type: 404 display treatment matches the brand.
- [ ] PENDING — Layout: message and home action fit all target widths.
- [ ] PENDING — Details: catch-all route and home link work.
- [ ] PENDING — Visuals: local ribbon asset; no generic placeholder.
- [ ] PENDING — Motion: no nonessential loop.

## Phase 0 baseline observations

- Current visual selectors use the `p27-` namespace rather than the required `fms-` prefix.
- Existing palette tokens differ from the requested Oat/Emerald/Coral swatches.
- `global.css` imports Google Fonts remotely; this must be removed when self-hosted fonts can be supplied.
- Current hero uses a campus SVG rather than the requested ribbon sculpture.
- Several files in older `components/common`, `components/layout`, `components/events`, `components/forms` and duplicate page folders are zero-byte legacy files; imports must be checked before cleanup.
- Existing public API-down notice was observed in the open local preview; API-dependent features need explicit loading/error/offline states.
- No screen is marked PASS at Phase 0. Visual pass/fail requires the rebuilt screens to be rendered and checked.
- Screenshot and 4-width overflow verification are currently BLOCKED by the lack of a controllable local project checkout/browser in this execution environment.


## Phase 2 source review record

- Public shell and hero source were reviewed for token use, hierarchy, keyboard focus, navigation states, responsive breakpoints and reduced-motion behavior.
- A visual screenshot pass and target-width overflow pass could not be performed through the read-only browser connector. These screens remain PENDING, not PASS.


## Phase 3 — Bands 2–3 source review record

- How It Works: role selector semantics, arrow navigation, focus handling, honest role descriptions, and an explicitly illustrative non-data preview were checked in source.
- Features: copy was checked against route and service behavior; session-conflict functionality is described as unavailable because the API does not expose session timetable fields. Motion details use transform/opacity and include reduced-motion overrides.
- Rendered nine-pass review and 375/768/1280/1440 overflow checks remain BLOCKED. Do not mark either band PASS until screenshot evidence is available.


## Phase 3 — Bands 4–5 source review record

- Featured Events reads page one from the real public event directory and caps the landing grid at six. Loading, empty, retry/error and offline states are present.
- Event cards use deterministic local SVG artwork because the event API has no image URL field. The UI omits seats, location and other data that the serializer does not return.
- The schedule rail displays the configured three calendar dates. It labels API-provided opening/closing values as registration windows and does not invent session slots.
- Screenshot-based visual checks and 375/768/1280/1440 overflow tests remain BLOCKED by the read-only browser. The bands remain PENDING for visual sign-off.


## Phase 3 — Bands 6–7 source review record

- Judge band calls the existing identity endpoint only for authenticated Judge accounts. Signed-out and non-Judge users receive distinct honest states.
- Queue, scoring and feedback are explicitly pending-backend; no example submissions, score values or progress metrics are rendered.
- Closing CTA links to existing Login and Registration paths. No email/contact address is invented. The timezone notice is explicit.
- The rendered nine-pass audit, reduced-motion screenshot review and 4-width overflow tests remain BLOCKED.


## Landing data-integrity corrections

- [x] Programme marquee no longer states unexposed track or delivery-format categories.
- [x] LIVE day marker reads the returned festivalClockAt calendar date, not the browser clock.
- [x] Three day labels remain visible while the first festival date is not configured.
- [x] Transport failures are classified separately from server/API errors.


## Phase 4 source review record

- Events directory: URL query parameters are the source of truth for title search, supported format/state filters, sort and page. Requests call the existing /events contract and use its pagination metadata.
- Event directory states: loading skeletons, honest empty state, retryable error and offline handling are implemented. Clear filters returns the URL to its default state.
- Event details: data is retrieved by the route code through the current detail endpoint; 404 is separated from service errors. Registration posts only for a signed-in participant and an Open event.
- Event visuals are six deterministic local SVG covers. No hot-linked image, invented location, available-seat figure or session time is shown.
- Screenshot review, keyboard testing and 375/768/1280/1440 overflow validation are still BLOCKED by the read-only browser. Do not mark these screens PASS yet.


## Phase 5 source review record

- Login is standalone split layout with local logo/ribbon assets, visible labels, autocomplete, password reveal, inline API error and a navigation-intent selector. It calls only `useAuth().login`; the server-returned role determines the destination. A safe same-site return path is preserved for users arriving from event details.
- Registration submits only `name`, `email`, `password`, `university` and `academicDivision`. Confirmation is client-only and is excluded from the request payload. Password rules mirror the current server validator; field errors are linked with `aria-describedby`.
- Success, error, loading and password strength states are represented without bypassing the existing AuthContext cookie/CSRF flow.
- Screenshot, contrast and 4-width overflow tests remain BLOCKED by the read-only browser connection; Login and Registration are not marked PASS.


## Phase 6 source review record

- Workspace shell is role-aware and uses only the existing route paths. Organizer New Event is a query-state of the current manage-events route, not a new backend route.
- Sidebar navigation uses real role names from AuthContext, local icons, active route state, reduced-motion overrides, and desktop fixed layout. Tablet/mobile uses a slide-over with backdrop, Escape, focus containment, body scroll lock and route-change close.
- Topbar clock is formatted with Asia/Karachi and includes a PKT suffix. Both sidebar and topbar provide the existing AuthContext logout action.
- Visual drawer, keyboard and 4-width overflow checks remain BLOCKED by the read-only browser. Shell remains PENDING visual audit.


## Phase 7 — Participant workspace source review

- Dashboard summary numbers come from `totalRegistrations` and the returned event list. Upcoming count is labelled as registration windows, not scheduled sessions.
- The registration list renders event code, title, format, state and registration opening/closing times from the participant dashboard payload.
- The conflict panel remains pending-backend because the participant contract has no session start/end or overlap collection. No conflict count is invented.
- Profile GET/PATCH uses the existing API. Only name and university are editable; email and academic division are read-only.
- Rendered visual checks and viewport overflow checks are still BLOCKED.


## Phase 8 — Integration and catch-all

- [x] Dashboard, auth and public routes use route-level lazy loading.
- [x] Existing protected route paths and role guard configuration retained.
- [x] Catch-all route renders a local SVG ribbon, a single 404 heading, and links back to home/events.
- [x] The 404 page includes a keyboard skip link and responsive single-column layout.
- [x] App continues to import the design system after App.css; main.jsx and pages.css were not edited.
- [ ] Production build — no local checkout/terminal is exposed in this session.
- [ ] Preview screenshots at 375/768/1280/1440 — no controllable browser/Playwright session is exposed.
- [ ] DOM overflow measurements at all four widths — no browser evaluation channel is exposed.
- [ ] Complete manual keyboard/screen-reader verification — requires an interactive browser.


## Role workspace shell normalization

- [x] The shared dashboard content boundary scopes consistent typography and form/table treatment to the role workspaces.
- [x] Interactive form controls receive a visible emerald focus outline.
- [x] Colors, radii and font families come from the design system tokens.
- [ ] Detailed per-workspace field/action review and interactive keyboard walkthrough remain pending a controllable browser.
- [ ] Four-width screenshots/overflow review remains blocked by the lack of a local browser/preview runtime.


## Phase 7 — Organizer workspace source review

- Dashboard metrics are derived from the API event collection and returned registrationCount values. No undocumented festival property or synthetic KPI is displayed.
- The Workshop meter counts published events whose server state is Open; the publish guard separately checks other published Workshop windows that overlap the candidate range.
- Event form validation reflects existing backend constraints: code 1–30 uppercase letters/digits, title 1–150, description 1–5000, Workshop/Competition, capacity 1–24 and fee PKR 0–6,000.
- datetime-local values use the backend's explicit Asia/Karachi parsing format (YYYY-MM-DDTHH:mm); no endpoint or backend change was made.
- Drafts with overlapping windows can still be saved. The Publish action is disabled when two published Workshop windows overlap the candidate. Unpublish is disabled after the window opens.
- Source review completed. Screenshots and responsive overflow testing remain BLOCKED by the read-only browser connection.


## Phase 7 — Admin workspace source review

- Admin overview reads user, publication, registration-state and festival counts from `/admin/dashboard`.
- User directory queries the existing `/admin/users` endpoint with its supported search and role filters. Client pagination is applied to the returned list because no server pagination contract exists.
- User created dates use PKT formatting. Role colors distinguish Participant, Organizer, Admin and Judge.
- Festival dates use the existing GET/PUT endpoint; the UI represents the automatic date lock after first publication and intentionally has no manual lock/unlock action.
- Official clock advancement uses the existing PATCH endpoint with `{ newClock }`. No new endpoint or database field is introduced.
- Source-only check completed; rendered screenshots, contrast and four-width overflow checks remain BLOCKED.


## Phase 7 — Judge workspace source review

- The authenticated Judge page calls only the existing `/judge/me` endpoint and uses the returned identity fields.
- A non-Judge session is explicitly denied the page content; loading, empty, error and offline states are present.
- Evaluation queue, score submission and feedback are marked pending-backend. No scoring input, queue row, progress value or sample data is rendered.
- Rendered screenshots and responsive viewport checks remain BLOCKED.


## Current branch source-only audit — 2026-12-18 UTC

The following checks were completed from the current branch source and repository tree; they are not substitutes for visual review:

- [x] Import references were checked across the active route, landing, shared UI, role-page and layout modules before removing zero-byte stubs.
- [x] The Participant navigation pair now has a real JSX implementation and adjacent stylesheet; it is rendered by the shared dashboard shell for the Participant role.
- [x] Dashboard nav uses the shared icon family and token-driven hover/focus states; a restrained coral indicator is applied to hover, focus and active navigation items.
- [x] Eight deterministic local event-cover SVG assets exist and are included in the event-card selector.
- [x] Asset references in active application code are local repository imports; no remote font or image source was added.
- [x] Legacy zero-byte placeholders not referenced by active source were removed; `main.jsx`, `pages.css`, auth/API protected files and backend are outside the change.
- [!] Visual review of every route, four-width screenshots, measured overflow, contrast verification and interactive reduced-motion/keyboard walkthrough are not marked PASS because a controllable browser is unavailable.
