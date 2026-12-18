import { Link, useNavigate } from "react-router";
import { useAuth } from "../../context/AuthContext";
import "./PublicLayout.css";

const DASHBOARD_PATHS = {
  participant: "/participant/dashboard",
  organizer: "/organizer/dashboard",
  admin: "/admin/dashboard",
  judge: "/judge"
};

export default function PublicLayout({ children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    try {
      await logout();
    } finally {
      navigate("/", { replace: true });
    }
  }

  return (
    <div className="p27-public-shell">
      <a className="p27-skip-link" href="#p27-main-content">
        Skip to content
      </a>

      <header className="p27-public-header">
        <div className="p27-public-header__inner">
          <Link
            to="/"
            className="p27-public-brand"
            aria-label="TECHFEST '26 home"
          >
            <span className="p27-public-brand__name">TECHFEST</span>
            <span className="p27-public-brand__year">'26</span>
          </Link>

          <nav className="p27-public-navigation" aria-label="Primary navigation">
            <Link to="/#overview">Overview</Link>
            <Link to="/#tracks">Tracks</Link>
            <Link to="/#events">Events</Link>
            <Link to="/#schedule">Schedule</Link>
          </nav>

          <div className="p27-public-header__actions">
            {user ? (
              <>
                <Link
                  to={DASHBOARD_PATHS[user.role] || "/"}
                  className="p27-public-button p27-public-button--outline"
                >
                  Workspace
                </Link>
                <button
                  type="button"
                  className="p27-public-button p27-public-button--coral"
                  onClick={handleLogout}
                >
                  Sign out
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="p27-public-button p27-public-button--outline"
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  className="p27-public-button p27-public-button--coral"
                >
                  Register
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <div id="p27-main-content" className="p27-public-content">
        {children}
      </div>

      <footer className="p27-public-footer">
        <div className="p27-public-footer__inner">
          <div className="p27-public-footer__main">
            <div className="p27-public-footer__identity">
              <Link to="/" className="p27-public-brand p27-public-brand--footer">
                <span className="p27-public-brand__name">TECHFEST</span>
                <span className="p27-public-brand__year">'26</span>
              </Link>
              <p className="p27-public-footer__description">
                University Technology Festival
                <span>Profile P27</span>
              </p>
            </div>

            <div className="p27-public-footer__information">
              <span className="p27-public-footer__eyebrow">
                FESTIVAL INFORMATION
              </span>
              <p>
                The official portal for festival events, registration,
                workshops, and competitions.
              </p>
              <p className="p27-public-footer__timezone">
                All event times are displayed in Pakistan Standard Time
                (UTC+05:00).
              </p>
            </div>

            <div className="p27-public-footer__portal">
              <span className="p27-public-footer__eyebrow">
                FESTIVAL WORKSPACE
              </span>
              <Link to="/login" className="p27-public-footer__cta">
                Enter the portal
                <span aria-hidden="true">↗</span>
              </Link>
            </div>
          </div>

          <div className="p27-public-footer__bottom">
            <span>© {new Date().getFullYear()} TECHFEST · P27</span>
            <div className="p27-public-footer__bottom-links">
              <Link to="/events">Event directory</Link>
              <Link to="/login">Portal login</Link>
            </div>
            <span>University Technology Festival</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
