# University Technology Festival Management System

A full-stack web application for managing a three-day university
technology festival. The system supports public event discovery,
participant registration, organizer event management, administrator
controls, and judge accounts.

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
-   Published event catalogue.
-   Search by event title.
-   Filter by event format and registration state.
-   Sort events and navigate paginated results.
-   Public event details.

### Participant

-   Participant account registration and sign-in.
-   Participant dashboard showing registered events.
-   Event registration while registration is open.
-   Profile viewing and permitted profile updates.

### Organizer

-   Organizer dashboard with event statistics.
-   Create events as drafts.
-   Edit, publish, and unpublish owned events.
-   Search and manage owned events.
-   Event scheduling and workshop-overlap validation.

### Administrator

-   Administrator dashboard and system summaries.
-   Configure festival title and first festival date.
-   Advance the official festival clock.
-   Create organizer and judge accounts.
-   Search and filter users.

### Judge

-   Judge sign-in and identity view.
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

Create a `.env` file inside the `backend/` directory. Configure the
MongoDB connection string, session secret, frontend origin, port, and
the other environment variables required by `backend/src/config/env.js`.

Example structure --- replace the placeholders with your own values:

``` env
NODE_ENV=development
PORT=5000
MONGODB_URI=your_mongodb_connection_string
SESSION_SECRET=replace_with_a_long_random_secret
CLIENT_ORIGIN=http://localhost:5173
FESTIVAL_TIMEZONE=Asia/Karachi
```

The backend may require additional session and proxy settings depending
on the environment. Check `backend/src/config/env.js` for the complete
list of required and optional variables.

If the frontend is deployed separately, configure its API base URL using
the Vite environment variable expected by the frontend:

``` env
VITE_API_BASE_URL=https://your-backend-domain/api
```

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

Review `backend/scripts/createAdmin.js` and the project's environment
configuration before running the script. Supply the required bootstrap
administrator values through local environment variables as expected by
that script. Do not put administrator credentials in source code or
commit them to Git.

After the initial administrator has been created, sign in and configure
the festival before creating and publishing events.

## Suggested First-Time Workflow

1.  Start the backend and frontend.
2.  Sign in using the provisioned administrator account.
3.  Configure the festival title, first festival date, and initial
    festival clock.
4.  Create organizer and judge accounts from the administrator area.
5.  Sign in as an organizer and create events.
6.  Review event dates and registration windows.
7.  Publish events before their registration opening times.
8.  Sign in as a participant, browse published events, and register when
    an event is open.
9.  Use the administrator festival clock controls to advance the stored
    festival time when required.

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

The backend exposes REST API routes under `/api`.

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
  -----------------------------------------------------------------------

## Testing and Production Build

Run backend tests:

``` bash
npm run test:backend
```

Run frontend tests:

``` bash
npm run test:frontend
```

Create a frontend production build:

``` bash
npm run build:frontend
```

Before deployment, configure production environment variables, HTTPS,
the correct frontend origin, secure session cookies, and a production
MongoDB connection. Deploy the frontend and backend using the deployment
provider's supported Node.js hosting configuration.

## Deployment Notes

-   Deploy the version intended for assessment from the `main` branch.
-   Use HTTPS for the deployed application.
-   Configure frontend and backend origins correctly.
-   Set production secrets in the hosting platform, not in GitHub.
-   Ensure MongoDB Atlas network access and database credentials are
    configured securely.
-   Create dedicated assessment accounts for the administrator and
    organizers, and share their credentials privately.
-   Verify that direct page access, refresh, authentication, role
    restrictions, and the main registration workflow work on the
    deployed URL.

## Repository

[GitHub
Repository](https://github.com/haseebsoul/FestivalManagementSystem)

------------------------------------------------------------------------

**Note:** This README documents the project's intended features and
setup. Confirm the final environment variable names, test results, and
deployment URLs against the actual configured project before submission.
