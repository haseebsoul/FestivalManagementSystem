# Task 2 Architecture, Data and UI Map

## 1. Existing application contract
- Existing role authentication remains the current Express session + CSRF implementation.
- Keep AuthContext.jsx, ProtectedRoute.jsx, main.jsx and api.js unchanged.
- New frontend requests live in frontend/src/services/task2Api.js and call the existing apiRequest() helper.
- Existing event ownership and role middleware remain the source of authorization.
- Task 1 Registration documents are immutable, read-only legacy records. Do not delete, rewrite or invent team details for them.

## 2. Backend additions

### Models
- backend/src/models/Entry.js — one workshop entrant or one competition team entry; immutable submission snapshot, queue sequence, decision timestamps and current lifecycle state.
- backend/src/models/Team.js — competition team name, captain, accepted member IDs, member snapshot and roster-lock state.
- backend/src/models/Invitation.js — single-use invitation token hash, sender, recipient, team, competition, expiry and terminal outcome.
- backend/src/models/Notification.js — one persistent dated notice per change and recipient, read state and idempotency key.

### Controllers
- backend/src/controllers/task2/entryController.js
- backend/src/controllers/task2/teamController.js
- backend/src/controllers/task2/invitationController.js
- backend/src/controllers/task2/notificationController.js
- backend/src/controllers/task2/organizerEntryController.js

### Routes
- backend/src/routes/task2/entryRoutes.js
- backend/src/routes/task2/teamRoutes.js
- backend/src/routes/task2/invitationRoutes.js
- backend/src/routes/task2/notificationRoutes.js
- backend/src/routes/task2/organizerEntryRoutes.js

### Services
- backend/src/services/task2/transactionService.js
- backend/src/services/task2/entryService.js
- backend/src/services/task2/teamService.js
- backend/src/services/task2/invitationService.js
- backend/src/services/task2/emailService.js
- backend/src/services/task2/notificationService.js
- backend/src/services/task2/waitingListService.js
- backend/src/services/task2/settlementService.js
- backend/src/services/task2/clockProcessor.js
- backend/src/services/task2/allowanceService.js

### Validators and scripts
- backend/src/validators/task2/entryValidators.js
- backend/src/validators/task2/teamValidators.js
- backend/src/validators/task2/invitationValidators.js
- backend/scripts/migrateTask2Entries.js

Existing integration points that may receive narrow Task 2 extensions: backend/src/app.js, backend/src/services/festivalService.js, backend/src/services/publicEventService.js, backend/src/services/participantService.js, backend/src/services/organizerDashboardService.js, and backend/src/models/Event.js / User.js. Each extension must be covered by regression tests. Existing task 1 routes and Registration model are not replaced.

## 3. Frontend additions

### API adapter
- frontend/src/services/task2Api.js — all Task 2 calls use apiRequest() and return normalized payloads. Do not change api.js.

### Participant pages
- frontend/src/pages/participant/teams/TeamsPage.jsx + TeamsPage.css
- frontend/src/pages/participant/invitations/InvitationsPage.jsx + InvitationsPage.css
- frontend/src/pages/participant/history/EntryHistoryPage.jsx + EntryHistoryPage.css
- frontend/src/pages/participant/notifications/NotificationsPage.jsx + NotificationsPage.css

### Organizer page
- frontend/src/pages/organizer/entries/OrganizerEventEntries.jsx + OrganizerEventEntries.css

### Shared components
- frontend/src/components/task2/entries/EntryStatus.jsx + EntryStatus.css
- frontend/src/components/task2/entries/AllowanceMeter.jsx + AllowanceMeter.css
- frontend/src/components/task2/entries/EntryClaimList.jsx + EntryClaimList.css
- frontend/src/components/task2/teams/TeamRoster.jsx + TeamRoster.css
- frontend/src/components/task2/teams/InvitationActions.jsx + InvitationActions.css
- frontend/src/components/task2/notifications/NotificationBell.jsx + NotificationBell.css

### Existing integration points
- frontend/src/App.jsx — add direct, role-protected Task 2 routes using the current ProtectedRoute.
- frontend/src/layouts/dashboard/DashboardLayout.jsx — add scoped participant/organizer navigation links.
- frontend/src/pages/public/EventDetailsPage.jsx — show authoritative availability, queue and registration state; route users to the correct workshop/team flow.
- frontend/src/pages/public/EventsPage.jsx — show returned availability and queue summary.
- frontend/src/pages/participant/dashboard/Dashboard.jsx — show confirmed/waiting entries and remaining allowance.
- frontend/src/pages/organizer/events/ManageEventsPage.jsx — link owned events to their entry inspector.

No protected auth or bootstrap files are in the Task 2 edit list.

## 4. Route map
- /participant/teams
- /participant/invitations
- /participant/history
- /participant/notifications
- /organizer/events/:code/entries

All participant routes require the participant role; the organizer route requires the organizer role. Direct URLs and refreshes must resolve. Event ownership must be checked server-side for every organizer endpoint.

## 5. UI standards
- Use existing Button and design-system tokens.
- Icons: @phosphor-icons/react, weight="duotone".
- Motion: framer-motion; respect prefers-reduced-motion and animate only transform/opacity.
- Sonner: ephemeral success/error feedback only.
- Persistent notices, invitation state and unread counts: MongoDB API.
- All event dates/times use Asia/Karachi and JetBrains Mono.
- Every new JSX file has an adjacent CSS file.
- Zero hardcoded hex colors in new component stylesheets.
- Zero page-level overflow at 375, 768, 1280 and 1440 pixels.

## 6. External integration
- Email is sent through a provider-neutral SMTP adapter (Nodemailer transport).
- Provider credentials are environment variables only.
- A mail delivery failure must not roll back committed business state; delivery state is recorded and can be retried safely.
