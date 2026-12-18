import { Route, Routes } from "react-router";
import { AuthProvider } from "./context/AuthContext";
import ProtectedRoute from "./routes/ProtectedRoute";
import HomePage from "./pages/public/HomePage";
import EventsPage from "./pages/public/EventsPage";
import EventDetailsPage from "./pages/public/EventDetailsPage";
import NotFoundPage from "./pages/public/NotFoundPage";
import LoginPage from "./auth/login/Login";
import RegistrationPage from "./auth/registration/Registration";
import ParticipantDashboard from "./pages/participant/dashboard/Dashboard";
import ParticipantProfile from "./pages/participant/profile/Profile";
import OrganizerDashboard from "./pages/organizer/dashboard/OrganizerDashboard";
import ManageEventsPage from "./pages/organizer/events/ManageEventsPage";
import AdminDashboard from "./pages/admin/dashboard/AdminDashboard";
import AdminFestival from "./pages/admin/festival/AdminFestival";
import AdminUsers from "./pages/admin/users/AdminUsers";
import Judge from "./pages/judge/Judge";
import "./App.css";
import "./styles/design-system.css";

export default function App() {
  return (
    <AuthProvider>
      <div className="p27-app fms-root fms-app">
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
            <Route path="/admin/festival" element={<AdminFestival />} />
            <Route path="/admin/users" element={<AdminUsers />} />
          </Route>
          <Route element={<ProtectedRoute allowedRoles={["judge"]} />}>
            <Route path="/judge" element={<Judge />} />
          </Route>
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </div>
    </AuthProvider>
  );
}