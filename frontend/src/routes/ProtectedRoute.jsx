import { Navigate, Outlet, useLocation } from "react-router";
import { useAuth } from "../context/AuthContext";

export default function ProtectedRoute({ allowedRoles = [] }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <main className="route-loading">
        <div className="loading-mark" />
        <p>Preparing your festival workspace...</p>
      </main>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (allowedRoles.length && !allowedRoles.includes(user.role)) {
    const destinations = {
      participant: "/participant/dashboard",
      organizer: "/organizer/dashboard",
      admin: "/admin/dashboard",
      judge: "/judge"
    };

    return <Navigate to={destinations[user.role] || "/"} replace />;
  }

  return <Outlet />;
}
