import { Route, Routes } from "react-router";
import { AuthProvider } from "./context/AuthContext";
import ProtectedRoute from "./routes/ProtectedRoute";
import HomePage from "./pages/public/HomePage";
import EventsPage from "./pages/public/EventsPage";
import EventDetailsPage from "./pages/public/EventDetailsPage";
import LoginPage from "./auth/login/Login";
import RegistrationPage from "./auth/registration/Registration";
import {
  ParticipantDashboard,
  ParticipantProfile
} from "./pages/ParticipantPages";
import { OrganizerDashboard, ManageEventsPage } from "./pages/OrganizerPages";
import { AdminDashboard, AdminUsersPage, JudgePage } from "./pages/AdminPages";

function PlaceholderPage({ title }) {
  return <main className="placeholder-page"><h1>{title}</h1></main>;
}

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/welcome" element={<HomePage />} />
        <Route path="/events" element={<EventsPage />} />
        <Route path="/events/:code" element={<EventDetailsPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegistrationPage />} />

        <Route element={<ProtectedRoute allowedRoles={["participant"]} />}>
          <Route path="/participant/dashboard" element={<ParticipantDashboard />} />
          <Route path="/participant/profile" element={<ParticipantProfile />} />
        </Route>

        <Route element={<ProtectedRoute allowedRoles={["organizer"]} />}>
          <Route path="/organizer/dashboard" element={<OrganizerDashboard />} />
          <Route path="/organizer/events" element={<ManageEventsPage />} />
        </Route>

        <Route element={<ProtectedRoute allowedRoles={["admin"]} />}>
          <Route path="/admin/dashboard" element={<AdminDashboard />} />
          <Route path="/admin/users" element={<AdminUsersPage />} />
        </Route>

        <Route element={<ProtectedRoute allowedRoles={["judge"]} />}>
          <Route path="/judge" element={<JudgePage />} />
        </Route>

        <Route path="*" element={<PlaceholderPage title="Page Not Found" />} />
      </Routes>
    </AuthProvider>
  );
}
