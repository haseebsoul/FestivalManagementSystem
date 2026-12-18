// Temporary compatibility exports for existing participant, organizer and admin pages.
// These pages still import PublicLayout from this module until their own migration phases.
export { default as PublicLayout } from "../layouts/public/PublicLayout";
export { default as HomePage } from "./public/HomePage";
export { default as EventsPage } from "./public/EventsPage";
export { default as EventDetailsPage } from "./public/EventDetailsPage";
export { default as LoginPage } from "../auth/login/Login";
export { default as RegisterPage } from "../auth/registration/Registration";
