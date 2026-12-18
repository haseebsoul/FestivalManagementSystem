import { useEffect, useState } from "react";
import { Link } from "react-router";
import { apiRequest } from "../../../services/api";
import DashboardLayout from "../../../layouts/dashboard/DashboardLayout";
import { formatDate, formatPakistanDate, unwrap } from "../../../utils/publicPageUtils";
import "./AdminDashboard.css";

function MetricSection({ eyebrow, title, metrics, link }) {
  return (
    <section className="p27-admin-metric-section">
      <header>
        <div>
          <span>{eyebrow}</span>
          <h2>{title}</h2>
        </div>
        {link && <Link to={link.to}>{link.label} ↗</Link>}
      </header>
      <div className="p27-admin-metric-grid">
        {metrics.map(([label, value]) => (
          <div key={label}>
            <span>{label}</span>
            <strong>{value === null || value === undefined ? "—" : value}</strong>
          </div>
        ))}
      </div>
    </section>
  );
}

export default function AdminDashboard() {
  const [dashboard, setDashboard] = useState(null);
  const [festival, setFestival] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    Promise.all([
      apiRequest("/admin/dashboard"),
      apiRequest("/admin/festival")
    ])
      .then(([dashboardResponse, festivalResponse]) => {
        if (!active) return;
        const data = unwrap(dashboardResponse);
        const festivalData = unwrap(festivalResponse);
        setDashboard(data);
        setFestival(festivalData?.festival || festivalData);
      })
      .catch((err) => {
        if (active) setError(err.message || "Administration data could not be loaded.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, []);

  const data = dashboard?.summary || dashboard?.stats || dashboard || {};
  const users = data.users || dashboard?.users || {};
  const userRoles = users.byRole || users;
  const events = data.events || dashboard?.events || {};
  const publicationStates = events.byPublicationStatus || events;
  const registrationStates = events.byRegistrationState || events;

  return (
    <DashboardLayout>
      <div className="p27-admin-heading">
        <span>ADMINISTRATION / P27</span>
        <h1>Festival control centre.</h1>
        <p>Review system-wide activity, manage accounts, and control festival configuration.</p>
      </div>

      {error && <div className="p27-admin-alert" role="alert">{error}</div>}

      {loading ? (
        <p className="p27-admin-muted">Loading administration overview…</p>
      ) : (
        <>
          <MetricSection
            eyebrow="ACCOUNT DIRECTORY"
            title="User accounts"
            link={{ to: "/admin/users", label: "Manage users" }}
            metrics={[
              ["TOTAL USERS", users.total ?? data.totalUsers],
              ["PARTICIPANTS", userRoles.participant ?? data.participants],
              ["ORGANIZERS", userRoles.organizer ?? data.organizers],
              ["JUDGES", userRoles.judge ?? data.judges],
              ["ADMINS", userRoles.admin ?? data.admins]
            ]}
          />

          <MetricSection
            eyebrow="EVENT PROGRAMME"
            title="Event activity"
            link={{ to: "/events", label: "Public directory" }}
            metrics={[
              ["TOTAL EVENTS", events.total ?? data.totalEvents],
              ["DRAFTS", publicationStates.Draft ?? data.drafts],
              ["PUBLISHED", publicationStates.Published ?? data.publishedEvents],
              ["UPCOMING", registrationStates.Upcoming ?? data.upcomingEvents],
              ["OPEN", registrationStates.Open ?? data.openEvents],
              ["CLOSED", registrationStates.Closed ?? data.closedEvents]
            ]}
          />

          <section className="p27-admin-festival-summary">
            <div>
              <span>FESTIVAL CONFIGURATION / P27</span>
              <h2>{festival?.title || "Festival not configured"}</h2>
              <p>
                First day: {festival?.firstFestivalDate ? formatPakistanDate(festival.firstFestivalDate) : "Not set"}
                {festival?.festivalClockAt && <> · Official clock: {formatDate(festival.festivalClockAt)}</>}
              </p>
              <strong className={festival?.datesLocked ? "is-locked" : "is-editable"}>
                {festival?.datesLocked ? "Festival dates permanently locked" : "Festival date configuration editable"}
              </strong>
            </div>
            <Link to="/admin/festival">Open festival settings ↗</Link>
          </section>
        </>
      )}
    </DashboardLayout>
  );
}
