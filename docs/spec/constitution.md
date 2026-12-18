# Festival Management System — Frontend Constitution

Version: 1.0  
Status: Governing frontend constitution  
Branch: `refactor/festival-frontend`

## 1. Product integrity

1. The product is the P27 University Technology Festival portal. The frontend must explain and support the actual festival workflow for participants, organizers, administrators and judges.
2. Existing API behavior is the source of truth. UI requirements never authorize a new endpoint, schema, role, data field, lifecycle rule or server-side capability.
3. Display only values returned by the API or derived deterministically from returned values using documented rules. Never fabricate events, people, counts, registrations, scores, conflict results, locations, testimonials or activity.
4. When a capability or field is absent, omit it or label it honestly as unavailable/pending. Never use a mock surface as a substitute for a missing backend capability.
5. A visible action must map to an existing route or API operation. A control that cannot perform its advertised action must not be rendered as actionable.

## 2. Protected boundaries

The following are immutable throughout the frontend rebuild:

- `frontend/src/context/AuthContext.jsx`
- `frontend/src/routes/ProtectedRoute.jsx`
- `frontend/src/services/api.js`
- `frontend/src/main.jsx`
- All files under `backend/`
- All MongoDB model/schema files

The legacy `frontend/src/styles/pages.css` remains in the repository and remains imported by the protected `main.jsx`. New UI must not import it. New design-system overrides load from `App.jsx` after the entry-point styles, and new CSS is scoped under `fms-` project-prefixed roots. Legacy leakage is corrected only from new stylesheets.

## 3. Architecture and maintainability

1. React components use JSX with an adjacent CSS file for each component/page.
2. New reusable UI belongs in `frontend/src/components/ui/`.
3. Keep page routes in the route map already present in `App.jsx`; add only routes supported by a real page and the existing application contract.
4. Prefer small, named components and explicit props. Keep data fetching, formatting and display concerns separable.
5. Route-level code splitting is preferred where it does not change route semantics.
6. Every imported asset must exist in the repository. No hotlinked or remote visual assets are permitted.
7. No empty files, TODO markers, lorem ipsum or substitute “coming soon” pages remain in the rebuilt surface.

## 4. Security and authentication

1. Authentication is performed only through the existing `useAuth()` contract.
2. The existing backend uses an HttpOnly server session cookie and CSRF token flow through `apiRequest`; it is not a frontend-managed JWT/local-storage flow.
3. Never store credentials, session identifiers or tokens in local storage or bypass `AuthContext`.
4. The authenticated user's server-returned role is authoritative. A role selector may communicate navigation intent but cannot grant or change access.
5. All protected pages continue to rely on the existing `ProtectedRoute`.

## 5. Visual language

1. Use the Oat, Emerald and Coral palette with the supplied 60/30/10 intent and exact tokens defined in the master build specification.
2. Oat is neutral pale grey-white, not yellow cream. Emerald carries structure. Coral is scarce and semantic.
3. Anton is the display direction, Manrope the UI direction and JetBrains Mono the data/time direction where the assets can be supplied and self-hosted.
4. Spacing follows a 4px rhythm. Color, spacing, radius, shadow and motion values are tokens.
5. New selectors are scoped below the `fms-` namespace. Avoid global element styling outside the foundation reset.
6. Use one consistent line-icon style. Emoji are not UI icons.
7. Visual richness belongs in the festival ribbon and meaningful product content, not in noisy chrome, generic gradients, decorative cards or unsupported charts.

## 6. Accessibility and motion

1. Every route has landmarks, one page-level `h1`, a skip link, visible keyboard focus and labels for every input.
2. Async status changes use live regions. Error text is associated with the relevant field or form.
3. Dialogs support keyboard dismissal, focus containment and focus return.
4. Touch controls target at least 44px where practical.
5. Honor `prefers-reduced-motion`. Do not animate layout properties; motion is limited to opacity and transform.
6. Color never carries status by itself.

## 7. Responsive and quality gates

The target viewport widths are 375, 768, 1280 and 1440 CSS pixels. No page-level horizontal overflow is permitted. Horizontal data rails may scroll only inside their own clearly bounded containers.

Before a phase is called verified:
- Run the frontend production build when the repository is available in a build-capable environment.
- Capture screenshots of the routes changed at all four target widths.
- Check the page for overflow and keyboard states.
- Apply the Unslop checklist and record findings.
- Confirm protected files and backend remain unchanged.
- Record the commit and verification evidence in the project docs.

## 8. Change control

When a requirement conflicts with an existing backend contract, preserve the backend contract and document the narrower UI behavior in `docs/design-decisions.md`. Never silently reinterpret a registration window as a workshop session, a missing value as zero, or an unavailable API as an empty successful result.
