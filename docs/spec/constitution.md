# Festival Management System — Project Constitution

Version: 1.1  
Status: Governing project constitution with Task 2 scope amendment

## 1. Product integrity

1. The product is the P27 University Technology Festival portal. It must support the real festival workflow for participants, organizers, administrators and judges.
2. Existing API behavior is the source of truth. UI requirements never authorize fabricated data, unsupported statuses, mock results or pretend actions.
3. Display only values returned by the API or derived deterministically from returned values using documented rules.
4. When a capability or field is absent, omit it or label it honestly as unavailable. Never substitute mock data.
5. Every visible action maps to a real route or API operation.

## 2. Protected boundaries

The following frontend files remain protected:
- frontend/src/context/AuthContext.jsx
- frontend/src/routes/ProtectedRoute.jsx
- frontend/src/services/api.js
- frontend/src/main.jsx

The legacy frontend/src/styles/pages.css remains in the repository and imported by main.jsx. New UI uses the existing design system and scoped styles; do not modify protected bootstrap/auth files to add Task 2.

The original frontend-rebuild restriction on all backend files and all database models is superseded for Task 2 only by section 9 below. Outside Task 2, Task 1 backend behavior and schemas remain protected.

## 3. Architecture and maintainability

1. Every new React component/page uses JSX with an adjacent CSS file.
2. Keep new reusable UI small and responsibility-focused.
3. Add only routes supported by real backend operations.
4. Every imported asset must exist in the repository.
5. No empty files, TODO markers, lorem ipsum or nonfunctional placeholder actions remain in shipped Task 2 UI.

## 4. Security and authentication

1. Authentication is performed only through existing useAuth() and the current Express session + CSRF contract.
2. Never add a JWT/local-storage authentication layer or bypass AuthContext.
3. The server-returned role is authoritative.
4. All protected pages continue to rely on existing ProtectedRoute.
5. No credentials, session identifiers, raw invitation tokens, SMTP passwords or production account passwords enter source control.

## 5. Visual language

1. Use the existing Oat / Emerald / Coral design tokens.
2. Anton is the display direction, Manrope the UI direction and JetBrains Mono the date/time/data direction.
3. Spacing follows a 4px rhythm. Colors, spacing, radius, shadows and motion use design tokens.
4. New selectors are scoped below the fms- namespace.
5. Use @phosphor-icons/react with weight="duotone"; emoji are not functional UI icons.
6. Use existing Button components; avoid competing UI primitives without a documented need.

## 6. Accessibility and motion

1. Every route has landmarks, one page-level h1, visible keyboard focus and labels for every input.
2. Async states use accessible live regions.
3. Dialogs support keyboard dismissal, focus containment and focus return.
4. Touch targets are at least 44px where practical.
5. Honor prefers-reduced-motion. Animate transform/opacity only.
6. Color never communicates status by itself.

## 7. Responsive and quality gates

Target widths: 375, 768, 1280 and 1440 CSS pixels. No page-level horizontal overflow is permitted.

A phase is verified only after its relevant backend tests, frontend build, API/role checks, and required rendered/browser checks produce evidence. Unavailable checks are recorded as not run, never as passed.

## 8. Change control

When a requirement conflicts with an existing Task 1 backend contract, preserve Task 1 unless the Task 2 assignment explicitly requires an additive extension. Document each such extension in docs/design-decisions.md and add regression tests.

## 9. Task 2 scope amendment

This section applies only on feature/task-2-registration-workflow and supersedes earlier clauses that prohibited all backend or model edits.

1. Backend changes are permitted across all Task 2 phases, strictly for the entry/team/invitation/waiting-list/settlement/notification domain and the narrow API, public availability, organizer inspection and festival-clock integration required by Task 2.
2. Add new Entry, Team, Invitation and Notification models. Do not replace the Task 1 Registration model.
3. Existing Task 1 Registration documents remain read-only. They count toward occupancy, duplicate-entry prevention and the five-confirmed-entry allowance; their missing team history is never fabricated.
4. Existing User and Event models may receive only documented Task 2 coordination fields needed for stable event sequence allocation or transaction serialization. Do not change authentication, roles, permissions, publication rules, event ownership or unrelated scheduling behavior.
5. Add Task 2 routes under a scoped namespace and use existing authenticate/authorize middleware. Organizer queries must be constrained by the authenticated organizer's ownership.
6. All Task 2 time rules use the stored festivalClockAt interpreted in Asia/Karachi. Never substitute system time.
7. All multi-document business changes use MongoDB transactions and are tested on a replica set.
8. Migrations are idempotent, default to --dry-run and must refuse live Atlas/production targets.
9. SMTP integration is provider-neutral; secrets exist only in environment variables. Persistent notices are MongoDB records, not toasts.
10. Do not edit AuthContext.jsx, ProtectedRoute.jsx, main.jsx or api.js. Use task2Api.js as an additive wrapper around apiRequest().
11. Task 2 commits remain separate from Task 1 history. Do not merge to main or deploy production until the acceptance matrix passes and the owner approves the release.
