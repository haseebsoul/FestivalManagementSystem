import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router";
import { AuthProvider } from "./context/AuthContext";
import ProtectedRoute from "./routes/ProtectedRoute";
import "./App.css";
import "./styles/design-system.css";

const HomePage = lazy(() => import("./pages/public/HomePage"));
const EventsPage = lazy(() => import("./pages/public/EventsPage"));
const EventDetailsPage = lazy(() => import("./pages/public/EventDetailsPage"));
const LoginPage = lazy(() => import("./auth/login/Login"));
const RegistrationPage = lazy(() => import("./auth/registration/Registration"));
const NotFoundPage = lazy(() => import("./pages/public/NotFoundPage"));

const ParticipantDashboard = lazy(() => import("./pages/participant/dashboard/Dashboard"));
const ParticipantProfile = lazy(() => import("./pages/participant/profile/Profile"));
const OrganizerDashboard = lazy(() => import("./pages/organizer/dashboard/OrganizerDashboard"));
const ManageEventsPage = lazy(() => import("./pages/organizer/events/ManageEventsPage"));
const AdminDashboard = lazy(() => import("./pages/admin/dashboard/AdminDashboard"));
const AdminFestival = lazy(() => import("./pages/admin/festival/AdminFestival"));
const AdminUsers = lazy(() => import("./pages/admin/users/AdminUsers"));
const Judge = lazy(() => import("./pages/judge/Judge"));

function RouteLoading() {
  return (
    <div className="fms-route-loading" role="status" aria-live="polite">
      <span className="fms-route-loading__mark" aria-hidden="true"/>
      <span>Loading festival workspace</span>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <Suspense fallback={<RouteLoading/>}>
        <div className="p27-app">
          <Routes>
            <Route path="/" element={<HomePage/>}/>
            <Route path="/welcome" element={<HomePage/>}/>
            <Route path="/events" element={<EventsPage/>}/>
            <Route path="/events/:code" element={<EventDetailsPage/>}/>
            <Route path="/login" element={<LoginPage/>}/>
            <Route path="/register" element={<RegistrationPage/>}/>

            <Route element={<ProtectedRoute allowedRoles={["participant"]}/>}>
              <Route path="/participant/dashboard" element={<ParticipantDashboard/>}/>
              <Route path="/participant/profile" element={<ParticipantProfile/>}/>
            </Route>

            <Route element={<ProtectedRoute allowedRoles={["organizer"]}/>}>
              <Route path="/organizer/dashboard" element={<OrganizerDashboard/>}/>
              <Route path="/organizer/events" element={<ManageEventsPage/>}/>
            </Route>

            <Route element={<ProtectedRoute allowedRoles={["admin"]}/>}>
              <Route path="/admin/dashboard" element={<AdminDashboard/>}/>
              <Route path="/admin/festival" element={<AdminFestival/>}/>
              <Route path="/admin/users" element={<AdminUsers/>}/>
            </Route>

            <Route element={<ProtectedRoute allowedRoles={["judge"]}/>}>
              <Route path="/judge" element={<Judge/>}/>
            </Route>

            <Route path="*" element={<NotFoundPage/>}/>
          </Routes>
        </div>
      </Suspense>
    </AuthProvider>
  );
}
