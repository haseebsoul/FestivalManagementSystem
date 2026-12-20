# University Technology Festival Management System

A full-stack web application for managing a three-day university
technology festival. The system supports public event discovery and the
published three-day program, participant and team registration, organizer
event management, venue scheduling, invoicing and simulated payments,
refunds, attendance, judge evaluation and results publication, appeals,
administrator controls, and audit/financial reporting.

**Course:** CSC336 --- Web Technologies\
**Festival Profile:** P27\
**Project:** University Technology Festival Management System

------------------------------------------------------------------------

## Overview

The application manages one university festival across three consecutive
calendar days. Administrators configure the festival and control its
official clock. Organizers create and manage their own events, while
participants browse published events and register when registration is
open.

Event registration states are calculated from the stored festival clock
rather than the computer's current time. This allows the administrator
to advance the festival timeline for controlled testing and festival
operations.

## Main Features

### Public website

-   Festival home page with festival information and registration
    deadlines.
-   Published event catalogue with search, format/registration-state
    filters, sorting, and pagination.
-   Public event details.
-   Public three-day program (`/program`): scheduled sessions with venue
    and PKT times, unscheduled published events, and cancellations.
-   Published Competition results (`/results/:eventCode`) with ranks and
    weighted criterion scores.

### Participant

-   Participant account registration and sign-in.
-   Participant dashboard, profile, teams, invitations, notifications,
    and entry history.
-   Workshop registration and Competition team entry while registration
    is open, with waiting-list settlement.
-   Invoice statement per confirmed entry (20% early-bird discount where
    eligible), simulated payment submission by the entry captain, and
    refund entitlement/installment tracking.
-   Ranked-team captains may appeal one criterion score within 24 hours
    of first results publication.

### Organizer

-   Organizer dashboard with event statistics.
-   Create events as drafts; edit, publish, and unpublish owned events.
-   Schedule owned published events into venues (30-minute increments,
    09:00-18:00 PKT) with venue/participant/judge conflict checks.
-   Inspect confirmed entries and waiting claims; withdraw owned entries.
-   Open attendance after registration closes, mark the locked roster
    present/absent, and finalize qualification (captain plus 75%).
-   Preview and publish Competition results once all three judges have
    evaluated every qualified team.

### Administrator

-   Administrator dashboard and system summaries.
-   Configure festival title and first festival date; advance the
    official festival clock.
-   Create organizer and judge accounts; search and filter users.
-   Manage venues; assign exactly three judges to scheduled
    Competitions; cancel published events (full verified-payment refund
    entitlement, allocations released, no reopening).
-   Verify/reject simulated payments, backfill missing invoices, and
    record refund installments against remaining entitlements.
-   Rule on appeals (acceptance republishes results), inspect the
    append-only audit log, and view financial/status reports.

### Judge

-   Judge workspace listing only assigned Competitions with finalized,
    qualified teams.
-   Save private evaluation drafts and submit immutable scored versions
    (design/execution/impact, whole numbers 0-100).
-   Judge accounts do not receive organizer or administrator
    permissions.

## Business Rules

-   The festival lasts exactly three consecutive calendar days.
-   The festival clock uses Pakistan time (`Asia/Karachi`) and can only
    move forward.
-   Festival dates become locked after the first event is published.
-   Event codes use uppercase English letters and digits and cannot be
    changed after creation.
-   Event capacity must be between 1 and 24.
-   Registration fees must be between PKR 0 and PKR 6,000.
-   New events are saved as drafts.
-   Only an event's owner can manage it; administrators have
    administrative access.
-   Events can only be published before their registration opening time.
-   Registration closes strictly before midnight on the first festival
    date.
-   A participant can register only while an event is open and cannot
    register for the same event twice.
-   Each registration represents one workshop attendee or one
    competition team.
-   An organizer can have no more than two overlapping published
    workshop registration windows. Competition events are exempt.
-   Sessions run in 30-minute increments between 09:00 and 18:00 PKT on
    the three festival days; a venue, participant, or judge cannot be in
    two overlapping sessions (back-to-back sessions are allowed).
-   One invoice per confirmed entry. The 20% early-bird discount
    (half-up paisa rounding) applies only when confirmation is strictly
    before the registration-window midpoint. Payments are simulated
    references for the full outstanding balance; one pending payment per
    entry and references are globally unique.
-   Voluntary withdrawal refunds 90% of verified payments; organizer,
    administrator, and cancellation withdrawals refund 100%. Refunds are
    paid in installments capped at the remaining entitlement.
-   Attendance requires a scheduled session, locks the submitted roster,
    and only settled entries can be marked present. Competition
    qualification requires the captain plus at least 75% present.
-   Exactly three distinct judges per Competition, assigned before
    attendance opens. Results weight design/execution/impact 45/35/20,
    use dense ranks, and stay hidden until the owning organizer
    publishes them.
-   One appeal per ranked team within 24 hours of first publication; an
    accepted appeal creates a new publication version without rewriting
    judge evaluations.

## Technology Stack

  Layer            Technologies
  ---------------- ----------------------------------------------------
  Frontend         React, Vite, React Router
  Backend          Node.js, Express
  Database         MongoDB, Mongoose
  Authentication   Server-side sessions, bcrypt
  Security         Helmet, CORS, CSRF protection, rate limiting
  Testing          Node.js test runner, Vitest, React Testing Library

## Project Structure

``` text
FestivalManagementSystem/
├── backend/
│   ├── scripts/
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── models/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── utils/
│   │   ├── validators/
│   │   ├── app.js
│   │   └── server.js
│   └── package.json
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── context/
│   │   ├── pages/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── index.html
│   └── package.json
├── .gitignore
└── package.json
```

## Prerequisites

Install the following before running the project:

-   Node.js (version 22.12.0 or later).
-   npm.
-   MongoDB Atlas account or a reachable MongoDB deployment.
-   Git.

## Installation

Clone the repository:

``` bash
git clone https://github.com/haseebsoul/FestivalManagementSystem.git
cd FestivalManagementSystem
```

Install backend dependencies:

``` bash
npm install --prefix backend
```

Install frontend dependencies:

``` bash
npm install --prefix frontend
```

Alternatively, from the project root:

``` bash
npm run install:all
```

## Environment Configuration

Copy `backend/.env.example` to `backend/.env` and fill in your own
values. It lists every variable read by `backend/src/config/env.js`:

| Variable | Required | Notes |
|---|---|---|
| `MONGODB_URI` | Yes | MongoDB Atlas / replica-set connection string |
| `SESSION_SECRET` | Yes | At least 32 characters |
| `NODE_ENV` | No | `production` also forces secure session cookies |
| `PORT` | No | Default `5000` (hosting platforms inject their own) |
| `CLIENT_ORIGIN` | Production | Exact frontend origin, e.g. the Vercel URL |
| `APP_BASE_URL` | No | Public app URL used in invitation links; defaults to `CLIENT_ORIGIN` |
| `SESSION_NAME`, `SESSION_MAX_AGE_MS` | No | Session cookie name/lifetime |
| `SESSION_COOKIE_SECURE` | Production | Must be `true` in production |
| `SESSION_COOKIE_SAME_SITE` | No | `lax` (default), `strict`, or `none` (`none` requires secure cookies) |
| `TRUST_PROXY` | Behind proxy | `true` on Render/Vercel-style hosting |
| `FESTIVAL_TIMEZONE` | No | `Asia/Karachi` |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | No | Optional invitation email; unset means email is skipped |

Frontend API base URL (Vite build-time variable):

``` env
# Production on Vercel: same-origin through the frontend/vercel.json
# rewrite to the Render API. This keeps session cookies first-party.
VITE_API_BASE_URL=/api
```

For local development the frontend defaults to
`http://localhost:5000/api`, so no frontend `.env` is needed. If you
instead point `VITE_API_BASE_URL` directly at a cross-origin API domain,
the backend must also use `SESSION_COOKIE_SAME_SITE=none` with
`SESSION_COOKIE_SECURE=true` and the exact `CLIENT_ORIGIN`.

**Security:** Never commit `.env` files, database credentials, session
secrets, or real user passwords. Keep production secrets in the hosting
provider's environment-variable settings.

## Running the Application

Open two PowerShell terminals from the project root.

**Terminal 1 --- Backend**

``` powershell
npm run dev:backend
```

The backend runs on the configured port (default: `5000`).

**Terminal 2 --- Frontend**

``` powershell
npm run dev:frontend
```

Vite normally serves the frontend at:

``` text
http://localhost:5173
```

Backend health endpoint:

``` text
http://localhost:5000/api/health
```

## Initial Administrator Setup

The application uses an administrator account provisioned through the
backend bootstrap script rather than public administrator registration.
With `backend/.env` configured, run once from the repository root:

``` bash
BOOTSTRAP_ADMIN_NAME="Festival Admin" \
BOOTSTRAP_ADMIN_EMAIL="admin@example.com" \
BOOTSTRAP_ADMIN_PASSWORD="replace-with-a-strong-password" \
node backend/scripts/createAdmin.js
```

The password must be 10-128 characters with a letter and a number. The
script refuses to run once an administrator already exists. Do not put
administrator credentials in source code or commit them to Git.

After the initial administrator has been created, sign in and configure
the festival before creating and publishing events.

### Task 3 readiness seed (venues, organizer, judges, 12 events)

`backend/scripts/seedTask3Readiness.js` creates only missing venues,
organizer/judge accounts and 12 published festival events with poster
images (`frontend/public/events/*.svg`), staggered registration
opening/closing times and scheduled sessions across the three festival
days. It never updates or deletes existing records, and passwords come
from the environment only. It is a dry run by default:

``` bash
# Dry run: prints the plan, opens no database connection
node backend/scripts/seedTask3Readiness.js

# Apply against the database in backend/.env (or the shell environment)
SEED_CONFIRM=yes \
SEED_ORGANIZER_NAME="Festival Organizer" \
SEED_ORGANIZER_EMAIL="organizer@example.com" \
SEED_ORGANIZER_PASSWORD=<redacted>
SEED_JUDGE1_NAME="Judge One" SEED_JUDGE1_EMAIL="judge1@example.com" SEED_JUDGE1_PASSWORD=<redacted>
SEED_JUDGE2_NAME="Judge Two" SEED_JUDGE2_EMAIL="judge2@example.com" SEED_JUDGE2_PASSWORD=<redacted>
SEED_JUDGE3_NAME="Judge Three" SEED_JUDGE3_EMAIL="judge3@example.com" SEED_JUDGE3_PASSWORD=<redacted>
node backend/scripts/seedTask3Readiness.js --apply
```

Without `SEED_VENUES_JSON`, three default venues are used (HALLA 150,
HALLB 130, LAB1 30). Supply `SEED_VENUES_JSON` as a JSON array of
`{code,name,location,capacity,facilities}` to override. Re-running is
safe: existing venues/users/events are reported and left unchanged. The
same venues/accounts can also be created from the administrator UI
(**Venues** and **Users** pages).

The 12 seeded events (6 Competitions, 6 Workshops) are dated relative to
the configured first festival date: registration openings stagger over the
preceding two weeks and closings over the final evening (always strictly
before the first festival date), Workshop windows never overlap more than
two at a time, and sessions run 09:00–18:00 PKT across the three days
without venue conflicts. Competitions receive exactly three judges when
three judge accounts are available. Configure the festival first
(**Admin → Festival**); without a festival or an organizer account the
event part is skipped with a message. Organizers can change any event's
poster afterwards via the **Poster image URL** field in the event editor
(an https URL or a site-relative path such as `/events/hackathon.svg`;
blank restores the generic cover).

If the deployed database still contains test data (test events, a
placeholder festival title/dates or clock), clean it up as administrator
before assessment: set the real festival title, first date and clock on
**Admin → Festival**, unpublish or cancel test events, then seed venues
and accounts as above; the seed then creates the 12 published events. The seed
script intentionally does not delete or rename anything.

## Suggested First-Time Workflow

1.  Start the backend and frontend.
2.  Sign in using the provisioned administrator account.
3.  Configure the festival title, first festival date, and initial
    festival clock.
4.  Create venues, plus organizer and judge accounts (at least three
    judges per Competition) from the administrator area.
5.  Sign in as an organizer, create events, and publish them before
    their registration opening times.
6.  Participants register (Workshop) or submit team entries
    (Competition); captains submit simulated payments and the
    administrator verifies them.
7.  The organizer schedules published events into venues; the
    administrator assigns three judges to each scheduled Competition.
8.  Advance the festival clock past registration close, then the
    organizer opens attendance, marks rosters, and finalizes.
9.  Judges submit evaluations; the organizer publishes results;
    captains may appeal within 24 hours and the administrator rules.
10. Withdrawals/cancellations create refund entitlements, which the
    administrator pays out as installments. Reports and the audit log
    are under the administrator Task 3 pages.

## Available Root Scripts

  Command                    Purpose
  -------------------------- -------------------------------------------
  `npm run install:all`      Install backend and frontend dependencies
  `npm run dev:backend`      Start the backend in development mode
  `npm run dev:frontend`     Start the frontend development server
  `npm run test:backend`     Run backend tests
  `npm run test:frontend`    Run frontend tests
  `npm run build:frontend`   Build the frontend for production

## API Overview

The backend exposes REST API routes under `/api`. The full Task 3
contract (roles, idempotency keys, error codes) is in
[`docs/task3/API_REFERENCE.md`](docs/task3/API_REFERENCE.md), and the
phase-by-phase acceptance map is in
[`docs/task3/ACCEPTANCE_MATRIX.md`](docs/task3/ACCEPTANCE_MATRIX.md).

  -----------------------------------------------------------------------
  Area                    Base route              Purpose
  ----------------------- ----------------------- -----------------------
  Health                  `/api/health`           API and database health

  Authentication          `/api/auth`             Register participant,
                                                  sign in, sign out,
                                                  current user, CSRF
                                                  token

  Public                  `/api/home`,            Festival home, event
                          `/api/events`           catalogue, public event
                                                  details

  Administrator           `/api/admin`            Dashboard and user
                                                  administration

  Festival controls       `/api/admin/festival`   Festival configuration
                                                  and clock advancement

  Organizer               `/api/organizer`        Organizer dashboard and
                                                  event management

  Participant             `/api/participant`      Participant dashboard,
                                                  profile, event
                                                  registration

  Judge                   `/api/judge`            Judge identity

  Task 3 scheduling       `/api/task3/scheduling` Public program, venues,
                                                  session allocation

  Task 3 billing          `/api/task3/billing`    Statements, simulated
                                                  payments, verification

  Task 3 settlement       `/api/task3/settlement` Refund-due list and
                                                  refund installments

  Task 3 attendance       `/api/task3/attendance` Open, mark, finalize

  Task 3 judges           `/api/task3/judges`     Assignments, judge
                                                  workspace

  Task 3 evaluations      `/api/task3/evaluations` Drafts, submission,
                                                  preview, publication,
                                                  public results

  Task 3 appeals/audit    `/api/task3`            Appeals, audit log,
                                                  financial/status reports

  Task 3 cancellations    `/api/task3/cancellations` Event cancellation
  -----------------------------------------------------------------------

## Testing and Production Build

Run backend tests (Node test runner with an in-memory MongoDB replica
set; no live database is touched):

``` bash
npm run test:backend
```

Run frontend tests in CI mode:

``` bash
npm --prefix frontend test -- --run
```

Create a frontend production build:

``` bash
npm run build:frontend
```

## Deployment Notes

-   Frontend: Vercel with root directory `frontend`.
    `frontend/vercel.json` rewrites `/api/*` to the Render API
    (`https://festival-management-api.onrender.com`) and falls back to
    the SPA entry point. Set `VITE_API_BASE_URL=/api` in Vercel.
-   Backend: Render using the committed `render.yaml` blueprint (root
    directory `backend`, `npm install`, `npm start`, health check
    `/api/health`). Set the `sync: false` variables in the Render
    dashboard: `MONGODB_URI`, `SESSION_SECRET`, `CLIENT_ORIGIN` (the
    exact Vercel origin), `APP_BASE_URL`, and SMTP values if used.
-   Deploy the version intended for assessment from the `main` branch,
    over HTTPS, with MongoDB Atlas network access configured for the
    hosting provider.
-   Fresh deployment order: create the administrator (above), configure
    the festival, create venues and organizer/judge accounts (admin UI or the
    readiness seed above), then publish and schedule events. If confirmed entries predate Task 3
    invoicing, run **Backfill missing invoices** on the admin Payments
    page once.
-   Create dedicated assessment accounts for the administrator,
    organizers, and judges, and share their credentials privately.
-   Verify direct page access/refresh, login cookie persistence, role
    restrictions, and the full registration -> payment -> scheduling ->
    attendance -> evaluation -> publication workflow on the deployed
    URL before submission.

## Repository

[GitHub
Repository](https://github.com/haseebsoul/FestivalManagementSystem)
