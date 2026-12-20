import { lazy, Suspense } from "react";
import AppErrorBoundary from "./components/ui/AppErrorBoundary";
import { Navigate, Route, Routes, useLocation } from "react-router";
import { Toaster } from "sonner";
import { AuthProvider, useAuth } from "./context/AuthContext";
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
const TeamsPage = lazy(() => import("./pages/participant/teams/TeamsPage"));
const InvitationsPage = lazy(() => import("./pages/participant/invitations/InvitationsPage"));
const EntryHistoryPage = lazy(() => import("./pages/participant/history/EntryHistoryPage"));
const NotificationsPage = lazy(() => import("./pages/participant/notifications/NotificationsPage"));
const OrganizerDashboard = lazy(() => import("./pages/organizer/dashboard/OrganizerDashboard"));
const ManageEventsPage = lazy(() => import("./pages/organizer/events/ManageEventsPage"));
const OrganizerEventEntries = lazy(() => import("./pages/organizer/entries/OrganizerEventEntries"));
const AdminDashboard = lazy(() => import("./pages/admin/dashboard/AdminDashboard"));
const AdminFestival = lazy(() => import("./pages/admin/festival/AdminFestival"));
const AdminUsers = lazy(() => import("./pages/admin/users/AdminUsers"));
const VenuesPage = lazy(() => import("./pages/admin/venues/VenuesPage"));
const AdminTask3Page = lazy(() => import("./pages/admin/task3/AdminTask3Page"));
const ProgramSchedule = lazy(() => import("./pages/organizer/program/ProgramSchedule"));
const OrganizerResultsPage = lazy(() => import("./pages/organizer/results/OrganizerResultsPage"));
const JudgeAssignmentsPage = lazy(() => import("./pages/organizer/judges/JudgeAssignmentsPage"));
const PublicResultsPage = lazy(() => import("./pages/public/results/PublicResultsPage"));
const PublicProgramPage = lazy(() => import("./pages/public/program/PublicProgramPage"));
const Judge = lazy(() => import("./pages/judge/Judge"));

function RouteLoading() {
  return (
    <div className="fms-route-loading" role="status" aria-live="polite">
      <span className="fms-route-loading__mark" aria-hidden="true"/>
      <span>Loading festival workspace</span>
    </div>
  );
}

function InvitationAccessRoute() {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <RouteLoading/>;
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search + location.hash }}/>;
  }
  if (user.role !== "participant") {
    return <Navigate to={user.role === "organizer" ? "/organizer/dashboard" : user.role === "admin" ? "/admin/dashboard" : "/"} replace/>;
  }
  return <InvitationsPage/>;
}

export default function App() {
  return (
    <AuthProvider>
      <AppErrorBoundary>
      <Suspense fallback={<RouteLoading/>}>
        <div className="p27-app">
          <Toaster position="top-right" closeButton richColors/>
          <Routes>
            <Route path="/" element={<HomePage/>}/>
            <Route path="/welcome" element={<HomePage/>}/>
            <Route path="/events" element={<EventsPage/>}/>
            <Route path="/events/:code" element={<EventDetailsPage/>}/>
            <Route path="/results/:eventCode" element={<PublicResultsPage/>}/>
            <Route path="/program" element={<PublicProgramPage/>}/>
            <Route path="/login" element={<LoginPage/>}/>
            <Route path="/register" element={<RegistrationPage/>}/>

            <Route element={<ProtectedRoute allowedRoles={["participant"]}/>}>
              <Route path="/participant/dashboard" element={<ParticipantDashboard/>}/>
              <Route path="/participant/profile" element={<ParticipantProfile/>}/>
              <Route path="/participant/teams" element={<TeamsPage/>}/>
              <Route path="/participant/history" element={<EntryHistoryPage/>}/>
              <Route path="/participant/notifications" element={<NotificationsPage/>}/>
            </Route>
            <Route path="/participant/invitations" element={<InvitationAccessRoute/>}/>

            <Route element={<ProtectedRoute allowedRoles={["participant","organizer"]}/>}>
              <Route path="/organizer/events/:code/entries" element={<OrganizerEventEntries/>}/>
            </Route>

            <Route element={<ProtectedRoute allowedRoles={["organizer"]}/>}>
              <Route path="/organizer/dashboard" element={<OrganizerDashboard/>}/>
              <Route path="/organizer/events" element={<ManageEventsPage/>}/>
              <Route path="/organizer/program" element={<ProgramSchedule/>}/>
              <Route path="/organizer/results" element={<OrganizerResultsPage/>}/>
              <Route path="/organizer/judges" element={<JudgeAssignmentsPage/>}/>
            </Route>

            <Route element={<ProtectedRoute allowedRoles={["admin"]}/>}>
              <Route path="/admin/dashboard" element={<AdminDashboard/>}/>
              <Route path="/admin/festival" element={<AdminFestival/>}/>
              <Route path="/admin/users" element={<AdminUsers/>}/>
              <Route path="/admin/venues" element={<VenuesPage/>}/>
             <Route path="/admin/payments" element={<AdminTask3Page/>}/>
             <Route path="/admin/refunds" element={<AdminTask3Page/>}/>
             <Route path="/admin/judges" element={<AdminTask3Page/>}/>
             <Route path="/admin/cancellations" element={<AdminTask3Page/>}/>
             <Route path="/admin/appeals" element={<AdminTask3Page/>}/>
             <Route path="/admin/reports" element={<AdminTask3Page/>}/>
             <Route path="/admin/attendance" element={<AdminTask3Page/>}/>
             <Route path="/admin/withdrawals" element={<AdminTask3Page/>}/>
             <Route path="/admin/audit" element={<AdminTask3Page/>}/>
            </Route>

            <Route element={<ProtectedRoute allowedRoles={["judge"]}/>}>
              <Route path="/judge" element={<Judge/>}/>
            </Route>

            <Route path="*" element={<NotFoundPage/>}/>
          </Routes>
        </div>
      </Suspense>
      </AppErrorBoundary>
    </AuthProvider>
  );
}
