# Frontend Specification — P27 Festival Management System

Version: 1.0  
Branch: `refactor/festival-frontend`  
Status: Implementation specification, constrained by the existing backend

## 1. Objective

Rebuild the public site, login and participant registration pages, and all four role workspaces in one Oat/Emerald/Coral design language. The signature visual is a single folded emerald ribbon with coral inner light. The site must remain useful when the API is unavailable and must never invent backend data.

## 2. Route inventory

The current route contract in `frontend/src/App.jsx` is authoritative:

| Route | Screen | Access |
| --- | --- | --- |
| `/`, `/welcome` | Landing page | Public |
| `/events` | Event directory | Public |
| `/events/:code` | Event details | Public |
| `/login` | Login | Public |
| `/register` | Participant registration | Public |
| `/participant/dashboard` | Participant dashboard | Participant |
| `/participant/profile` | Participant profile | Participant |
| `/organizer/dashboard` | Organizer dashboard | Organizer |
| `/organizer/events` | Manage events and embedded editor | Organizer |
| `/admin/dashboard` | Admin dashboard | Admin |
| `/admin/users` | User directory and permitted account creation | Admin |
| `/admin/festival` | Festival configuration and clock | Admin |
| `/judge` | Judge identity workspace | Judge |
| `*` | Not found | Public |

There is no existing `/organizer/events/new` route. New-event creation remains an action inside `/organizer/events`. The event detail identifier is the immutable event `code`, not a database id.

## 3. Foundation and design tokens

### Palette

- Oat: `#F8F7F3`, `#EFEDE6`, `#E4E1D7`, `#D6D2C6`, `#A9A598`
- Emerald: `#07271F`, `#0B3B30`, `#1F5F4F`, `#2E8268`, `#BFDCD0`, `#DCEBE4`
- Coral: `#D9603C`, `#E8734E`, `#F08A66`, `#FBE3D9`
- Ink: `#0E1010`, `#4B5563`, `#7A8089`

Coral is restricted to primary actions, live indicators, deadlines, validation errors and the two workshop-window rule warnings. Use ink for text on coral. Verify text contrast at 4.5:1 for ordinary text and 3:1 for large text.

### Typography

Use self-hosted Anton for display, Manrope for body/UI, and JetBrains Mono for identifiers, dates, times and numeric data. Fluid type follows the master prompt. Do not load type from Google Fonts or another remote CDN. When Fontsource packages cannot be installed and committed with a consistent lockfile, record the limitation and do not add unresolved imports.

### Rhythm and motion

Use the 4px spacing base, 1240px content maximum, neutral hairline borders, modest ambient/lifted shadows and the specified motion durations/easing. Animate only transform and opacity. All motion honors reduced-motion preferences.

## 4. Shared UI kit

Build reusable JSX/CSS pairs under `frontend/src/components/ui/` for:
- Logo and brand marks
- Button variants and sizes, disabled/loading states
- PKT date/time display for instants and windows
- Status badge for actual lifecycle state
- Loading, empty, error, offline and pending-backend banners
- Skeletons matching real content shapes
- Workshop-window warning callout
- Accessible confirmation dialog
- Stat block and section heading
- Responsive data table
- Form field and validation state
- Scroll reveal and reduced-motion-aware marquee

Icons must be line icons with consistent stroke and sizing. Use the installed icon package if present; otherwise use authored inline SVGs rather than adding a missing package import.

## 5. Public shell

The public layout contains the brand, six navigation targets (Home, How It Works, Features, Events, Schedule, Contact), authentication actions, responsive mobile drawer, skip link and footer. The desktop navbar is a quiet floating pill. It becomes an oat/blurred surface after scrolling. The mobile drawer closes on Escape and route change, traps focus while open, and prevents body scrolling while active.

Signed-in navigation uses the current user from `useAuth`; it displays the user's actual role workspace and the existing logout operation. Do not duplicate authentication state.

## 6. Landing page

The landing page uses seven anchored bands plus footer:

1. **Hero — `#home`:** four-line Anton headline, concise festival statement, Explore Events and How It Works actions, right-side ribbon visual, current Pakistan-local clock. The clock is the device's current time formatted for Asia/Karachi; it must not be confused with the simulated festival clock.
2. **How It Works — `#how-it-works`:** accessible four-role tabs with synchronized numbered steps and product-like preview. Judge's only current API capability is identity lookup; do not imply scoring.
3. **Features — `#features`:** six evidence-based features. Do not claim schedule conflict detection unless the server supplies session times/conflicts. Do not claim venue, track taxonomy or other fields absent from the API.
4. **Events — `#events`:** up to six real published events from `GET /api/events?page=1`; status from server state; cover art selected deterministically from local assets when no API image exists. Loading, empty, error and offline states are distinct.
5. **Schedule — `#schedule`:** show the configured festival's real three-day span. The backend provides event registration-open/registration-close windows, not workshop session start/end times. The UI must label these windows accurately and must not call them session times. When no session schedule exists, show an honest pending/empty state rather than fictional sessions.
6. **Judging and Operations — `#judges`:** when signed in as judge, show the real `GET /api/judge/me` identity response; otherwise show the signed-out state. The evaluation queue, scoring and feedback remain pending-backend capabilities.
7. **Closing CTA — `#contact`:** account actions, timezone note and festival contact only if project data contains one.

The footer includes role links, PKT notice, current year, ribbon divider, and the authored credit/link specified in the master build prompt.

## 7. Events

### Directory

Use the existing `GET /api/events` contract:
- `search`: title search
- `format`: `Workshop` or `Competition`
- `state`: `Upcoming`, `Open` or `Closed`
- `sort`: `default`, `fee` or `closing`
- `page`: one-based page number; page size is six

Reflect supported controls in the URL query string. The response includes `events`, `pagination`, `filters` and `festivalClockAt`. Keep the page chrome rendered through API errors. There is no server filter for arbitrary tracks/categories.

### Details

Use `GET /api/events/:code`. Available fields include code, title, description, format, capacity, fee, registration opening/closing timestamps, state and organizer name. There is no venue, image, registration count, remaining-seat count or published session schedule in the public serializer. Omit those values. Registration uses `POST /api/participant/events/:code/register` and is available only to participants while server state is Open. Signed-out users go through login with a return path. Full/capacity conflicts are reported from the real API response; do not predict availability from absent counts.

## 8. Authentication

Use only `useAuth()` methods: `user`, `loading`, `login`, `register`, `logout`, `refreshUser`. Authentication is session-cookie and CSRF based. There is no frontend JWT handling.

Login sends `{ email, password }`. The authenticated server role controls access and destination. An entry-role selector must not block or override successful authentication.

Participant registration sends exactly:
`{ name, email, password, university, academicDivision }`.

Server validation:
- Name: 2–100 characters
- Email: valid, max 254
- Password: 10–128 characters, at least one letter and one digit
- University: 2–150 characters
- Academic division: A, B or C

Password confirmation and strength feedback are client-side only; never include confirmation in the API payload.

## 9. Dashboard shell

The authenticated shell has a deep-emerald sidebar and light content area. Desktop sidebar is fixed at approximately 240px; under 1024px it becomes an accessible slide-over drawer. Include role context, current page, live Asia/Karachi clock, user identity and existing logout action. Do not make a fake avatar menu or action.

Navigation:
- Participant: Dashboard, Profile
- Organizer: Dashboard, Manage Events, New Event action within Manage Events
- Admin: Dashboard, Users, Festival
- Judge: Judge Workspace

## 10. Role workspaces and real data

### Participant

- `GET /api/participant/dashboard` returns festivalClockAt, totalRegistrations and events with registrationId, registeredAt, code, title, format, fee, openingAt, closingAt and state.
- `GET /api/participant/profile` returns id, name, email, role, university and academicDivision.
- `PATCH /api/participant/profile` accepts name and/or university.
- The dashboard response does not contain schedule conflict flags or actual session schedule times. Do not fabricate a conflict panel or claim “all clear”. Show the available registrations and an explicit timetable-data-unavailable note where relevant.
- Profile allows edits only to name and university; email and academic division remain read-only.

### Organizer

- `GET /api/organizer/dashboard` returns festival clock metadata, counts for total/draft/published/upcoming/open/closed, and owned event rows with capacity and registrationCount.
- `GET /api/organizer/events?search=` supports title/code search and returns all matching events.
- Create uses `POST /api/organizer/events`; update uses `PUT /api/organizer/events/:id`; publishing/unpublishing use the existing PATCH endpoints.
- The server enforces no more than two overlapping published workshop windows per organizer. The UI may calculate overlap using the authoritative published registration windows and existing event rows, but the server remains definitive. Do not block saving a draft as though the server had already rejected it.

### Admin

- `GET /api/admin/dashboard` returns counts by role and event publication/registration state, plus festival metadata.
- `GET /api/admin/users?search=&role=` returns all matching users with name, email, role, university, academicDivision and createdAt. The API has no pagination parameters; any pagination is client-side after the complete result set is loaded.
- `POST /api/admin/users` creates Organizer or Judge only. The UI must not imply arbitrary role editing.
- Festival configuration uses `GET /api/admin/festival`, `PUT /api/admin/festival`, and `PATCH /api/admin/festival/clock` with `{ newClock }`.
- Festival clock can only move strictly forward.
- The festival spans three consecutive calendar days starting at firstFestivalDate.
- Dates become permanently locked automatically on the first event publication. There is no manual lock/unlock endpoint. Display `datesLocked` as server-owned status; never render a fake toggle or unlock action.

### Judge

- `GET /api/judge/me` returns id, name, email and role.
- No evaluation queue, submission list, scoring, feedback or judgement-status endpoint exists. Show identity and an honest pending-backend area only.

## 11. Data-state behavior

Every API-backed surface differentiates loading, successful empty, error and offline. Retry actions actually repeat the relevant request. Public navigation and page structure continue to render if API calls fail. A 404 is not an empty success. Never replace unknown numbers with zero.

All visible timestamps are presented in Asia/Karachi. The festival's stored clock (festivalClockAt) controls event state; the visitor's device clock may be used only for a separately labelled live wall clock. Format PKT timestamps centrally and consistently.

## 12. Assets

All imagery is local. Create or update the logo mark, full logo, mono logo, favicon, ribbon hero, ribbon divider, texture, event cover illustrations and role/empty/404 illustrations. Event covers are procedural/local where the API has no image field. Raster outputs should be WebP under 200 KB with intrinsic dimensions. Every image declares dimensions and uses lazy loading except the hero. The asset manifest lists each path, byte size, purpose and replaceable stock-photo filenames.

## 13. Quality gates

- No horizontal overflow at 375, 768, 1280 and 1440px on every route, including the open drawer.
- Data-table horizontal overflow stays inside the table wrapper.
- Keyboard-only navigation and focus states work.
- Reduced-motion disables moving ribbon/marquee/reveal translation.
- Contrast meets the stated ratios.
- One page-level h1 and semantic landmarks per route.
- Each route receives the Unslop passes and screen-specific checklist.
- Protected-file hashes remain unchanged.
- Build and screenshot evidence must be recorded; do not claim either when the environment cannot run it.
