import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { useAuth } from "../../context/AuthContext";
import "./DashboardLayout.css";

const NAVIGATION = {
  participant: [
    { label: "Overview", to: "/participant/dashboard" },
    { label: "My profile", to: "/participant/profile" },
    { label: "Event directory", to: "/events" }
  ],
  organizer: [
    { label: "Overview", to: "/organizer/dashboard" },
    { label: "Manage events", to: "/organizer/events" },
    { label: "Public directory", to: "/events" }
  ],
  admin: [
    { label: "Overview", to: "/admin/dashboard" },
    { label: "Festival settings", to: "/admin/festival" },
    { label: "User directory", to: "/admin/users" },
    { label: "Public directory", to: "/events" }
  ],
  judge: [
    { label: "Judge workspace", to: "/judge" }
  ]
};

const ROLE_LABELS = {
  participant: "Participant",
  organizer: "Organizer",
  admin: "Administrator",
  judge: "Judge"
};

function pakistanClock(date) {
  return new Intl.DateTimeFormat("en-PK", {
    timeZone: "Asia/Karachi",
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true
  }).format(date);
}

function breadcrumb(pathname) {
  const known = {
    "/participant/dashboard": "Participant / Overview",
    "/participant/profile": "Participant / Profile",
    "/organizer/dashboard": "Organizer / Overview",
    "/organizer/events": "Organizer / Events",
    "/admin/dashboard": "Administration / Overview",
    "/admin/festival": "Administration / Festival",
    "/admin/users": "Administration / Users",
    "/judge": "Judge / Workspace"
  };

  return known[pathname] || "Festival workspace";
}

export default function DashboardLayout({ children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [now, setNow] = useState(() => new Date());

  const role = String(user?.role || "").toLowerCase();
  const navigation = NAVIGATION[role] || [];

  const pageTitle = useMemo(
    () => breadcrumb(location.pathname),
    [location.pathname]
  );

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    setDrawerOpen(false);
  }, [location.pathname]);

  async function handleLogout() {
    try {
      await logout();
    } finally {
      navigate("/login", { replace: true });
    }
  }

  return (
    <div className="p27-dashboard-shell">
      {drawerOpen && (
        <button
          type="button"
          className="p27-dashboard-backdrop"
          aria-label="Close navigation"
          onClick={() => setDrawerOpen(false)}
        />
      )}

      <aside className={`p27-dashboard-sidebar ${drawerOpen ? "is-open" : ""}`}>
        <Link to="/" className="p27-dashboard-brand" aria-label="TECHFEST home">
          <span>TECHFEST</span>
          <b>'26</b>
        </Link>

        <div className="p27-dashboard-sidebar__context">
          <span>WORKSPACE / P27</span>
          <strong>{ROLE_LABELS[role] || "Festival account"}</strong>
        </div>

        <nav className="p27-dashboard-nav" aria-label="Workspace navigation">
          <span className="p27-dashboard-nav__label">WORKSPACE</span>
          {navigation.map((item) => {
            const active = location.pathname === item.to;

            return (
              <Link
                key={item.to}
                to={item.to}
                className={active ? "is-active" : ""}
                aria-current={active ? "page" : undefined}
              >
                <span className="p27-dashboard-nav__indicator" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="p27-dashboard-sidebar__bottom">
          <span className="p27-dashboard-sidebar__account-label">SIGNED IN AS</span>
          <strong>{user?.name || user?.email || "Festival user"}</strong>
          <span>{user?.email || ""}</span>
          <button type="button" onClick={handleLogout}>Sign out <span aria-hidden="true">↗</span></button>
        </div>
      </aside>

      <div className="p27-dashboard-main">
        <header className="p27-dashboard-topbar">
          <button
            type="button"
            className="p27-dashboard-menu"
            aria-label="Open navigation"
            aria-expanded={drawerOpen}
            onClick={() => setDrawerOpen(true)}
          >
            <span /><span />
          </button>

          <div className="p27-dashboard-topbar__crumb">
            <span>TECHFEST / P27</span>
            <strong>{pageTitle}</strong>
          </div>

          <div className="p27-dashboard-topbar__meta">
            <time dateTime={now.toISOString()}>{pakistanClock(now)}</time>
            <span className="p27-dashboard-role">{ROLE_LABELS[role] || "Account"}</span>
          </div>
        </header>

        <main className="p27-dashboard-content">
          {children}
        </main>
      </div>
    </div>
  );
}
