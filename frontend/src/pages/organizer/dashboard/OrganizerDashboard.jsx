import { useEffect, useState } from "react";
import { Link } from "react-router";
import { apiRequest } from "../../../services/api";
import DashboardLayout from "../../../layouts/dashboard/DashboardLayout";
import { unwrap } from "../../../utils/publicPageUtils";
import "./OrganizerDashboard.css";

const METRICS = [
  ["TOTAL EVENTS", (data) => data.totalEvents ?? data.total],
  ["DRAFTS", (data) => data.draft ?? data.drafts],
  ["PUBLISHED", (data) => data.published],
  ["UPCOMING", (data) => data.upcoming],
  ["OPEN", (data) => data.open],
  ["CLOSED", (data) => data.closed]
];

export default function OrganizerDashboard() {
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    apiRequest("/organizer/dashboard")
      .then((response) => {
        if (active) setDashboard(unwrap(response));
      })
      .catch((err) => {
        if (active) setError(err.message || "Organizer summary could not be loaded.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, []);

  const summary = dashboard?.summary || dashboard?.stats || dashboard || {};
  const events = dashboard?.events || dashboard?.recentEvents || [];

  return (
    <DashboardLayout>
      <div className="p27-organizer-heading">
        <span>ORGANIZER / OPERATIONS</span>
        <h1>Event operations.</h1>
        <p>Monitor your event portfolio and control each event's publication lifecycle.</p>
      </div>

      {error && <div className="p27-organizer-alert" role="alert">{error}</div>}

      <section className="p27-organizer-metrics" aria-label="Organizer event metrics">
        {METRICS.map(([label, select]) => {
          const value = select(summary);
          return (
            <div key={label}>
              <span>{label}</span>
              <strong>{loading || value === undefined || value === null ? "—" : value}</strong>
            </div>
          );
        })}
      </section>

      <section className="p27-organizer-recent">
        <div className="p27-organizer-section-heading">
          <div>
            <span>YOUR EVENT PORTFOLIO</span>
            <h2>Recent events</h2>
          </div>
          <Link to="/organizer/events">Manage events ↗</Link>
        </div>

        {loading && <p className="p27-organizer-muted">Loading event portfolio…</p>}

        {!loading && events.length === 0 && (
          <div className="p27-organizer-empty">
            <span>NO EVENTS CREATED</span>
            <h3>Start with an event draft.</h3>
            <p>Event drafts remain private until they are published.</p>
            <Link to="/organizer/events">Create an event ↗</Link>
          </div>
        )}

        {!loading && events.length > 0 && (
          <div className="p27-organizer-list">
            {events.slice(0, 6).map((event) => (
              <article key={event.id || event.code}>
                <div>
                  <span>{event.code}</span>
                  <h3>{event.title}</h3>
                  <small>{event.format}</small>
                </div>
                <strong>{event.publicationStatus || event.state || "—"}</strong>
                <Link to="/organizer/events">Manage ↗</Link>
              </article>
            ))}
          </div>
        )}
      </section>
    </DashboardLayout>
  );
}
