import { Link, useNavigate } from "react-router";
import { useAuth } from "../../context/AuthContext";
import "./PublicLayout.css";

import "../../styles/design-system.css";
import "../../styles/global.css";

export default function PublicLayout({ children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    navigate("/");
  }

  function getDashboardPath(role) {
    return {
      participant: "/participant/dashboard",
      organizer: "/organizer/dashboard",
      admin: "/admin/dashboard",
      judge: "/judge"
    }[role] || "/";
  }

  return (
    <div className="site-shell">
      <header className="site-header">
        <Link className="brand" to="/">
          <span className="brand-symbol">F</span>
          <span>TECHFEST<span className="brand-dot">.</span></span>
        </Link>

        <nav className="site-nav">
          <Link to="/">Home</Link>
          <Link to="/events">Events</Link>
        </nav>

        <div className="header-account">
          {user ? (
            <>
              <Link className="nav-link" to={getDashboardPath(user.role)}>
                Dashboard
              </Link>
              <button className="button button-secondary" onClick={handleLogout}>
                Sign Out
              </button>
            </>
          ) : (
            <>
              <Link className="nav-link" to="/login">Sign In</Link>
              <Link className="button button-primary" to="/register">Register</Link>
            </>
          )}
        </div>
      </header>

      {children}

      <footer className="site-footer">
        <Link className="brand" to="/">TECHFEST<span className="brand-dot">.</span></Link>
        <span>University Technology Festival · Profile P27</span>
      </footer>
    </div>
  );
}
