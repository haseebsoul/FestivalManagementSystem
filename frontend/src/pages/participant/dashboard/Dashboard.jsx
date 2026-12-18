import { useEffect, useState } from "react";
import { Link } from "react-router";
import { apiRequest } from "../../../services/api";
import { useAuth } from "../../../context/AuthContext";
import DashboardLayout from "../../../layouts/dashboard/DashboardLayout";
import { formatDate, unwrap } from "../../../utils/publicPageUtils";
import "./Dashboard.css";

function hasScheduleConflict(registration) {
  return Boolean(
    registration?.scheduleConflict ||
    registration?.conflict ||
    (Array.isArray(registration?.conflicts) && registration.conflicts.length)
  );
}

export default function ParticipantDashboard() {
  const { user } = useAuth();
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    apiRequest("/participant/dashboard")
      .then((response) => {
        if (active) setDashboard(unwrap(response));
      })
      .catch((err) => {
        if (active) setError(err.message || "Participant data could not be loaded.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, []);

  const registrationData =
    dashboard?.registrations ||
    dashboard?.events ||
    dashboard?.myRegistrations ||
    [];
  const registrations = Array.isArray(registrationData) ? registrationData : [];
  const hasConflictData = registrations.some((item) => {
    const event = item.event || item.eventId || item;
    return [item, event].some((record) =>
      ["scheduleConflict", "conflict", "conflicts"].some((key) =>
        Object.prototype.hasOwnProperty.call(record || {}, key)
      )
    );
  });
  const conflictCount = registrations.filter((item) => {
    const event = item.event || item.eventId || item;
    return hasScheduleConflict(item) || hasScheduleConflict(event);
  }).length;
  const total = dashboard?.totalRegistrations ?? registrations.length;

  return (
    <DashboardLayout>
      <div className="p27-page-heading">
        <span>PARTICIPANT / OVERVIEW</span>
        <h1>Your festival activity.</h1>
        <p>Review your registrations and keep track of upcoming event windows.</p>
      </div>

      {error && <div className="p27-page-alert" role="alert">{error}</div>}

      <section className="p27-participant-metrics" aria-label="Participant summary">
        <div>
          <span>REGISTERED EVENTS</span>
          <strong>{loading ? "—" : total}</strong>
        </div>
        <div>
          <span>ACADEMIC DIVISION</span>
          <strong>{dashboard?.academicDivision || dashboard?.division || user?.academicDivision || "—"}</strong>
        </div>
        <div>
          <span>SCHEDULE CONFLICTS</span>
          <strong>{loading || !hasConflictData ? "—" : conflictCount}</strong>
        </div>
      </section>

      <section className="p27-participant-registrations">
        <div className="p27-page-section-heading">
          <div>
            <span>YOUR ACTIVITY</span>
            <h2>My registrations</h2>
          </div>
          <Link to="/events">Browse events ↗</Link>
        </div>

        {loading && <p className="p27-page-muted">Loading your registrations…</p>}

        {!loading && registrations.length === 0 && (
          <div className="p27-page-empty">
            <span>NO REGISTRATIONS YET</span>
            <h3>Your festival schedule starts here.</h3>
            <p>Browse the published event directory to find a workshop or competition.</p>
            <Link to="/events">Explore the event directory ↗</Link>
          </div>
        )}

        {!loading && registrations.length > 0 && (
          <div className="p27-registration-list">
            {registrations.map((item, index) => {
              const event = item.event || item.eventId || item;
              const code = event.code || item.code;
              const conflict = hasScheduleConflict(item) || hasScheduleConflict(event);

              return (
                <article className="p27-registration-row" key={item._id || code || index}>
                  <div className="p27-registration-row__title">
                    <span>{code || "EVENT"}</span>
                    <h3>{event.title || item.title || "Registered event"}</h3>
                    <small>{event.format || item.format || "Festival event"}</small>
                  </div>
                  <div>
                    <span>REGISTRATION</span>
                    <strong>{item.state || event.state || "Confirmed"}</strong>
                  </div>
                  <div>
                    <span>REGISTERED ON</span>
                    <strong>{formatDate(item.registeredAt || item.createdAt)}</strong>
                  </div>
                  {conflict && (
                    <div className="p27-registration-conflict" role="status">
                      Schedule conflict reported by server
                    </div>
                  )}
                  {code && <Link to={`/events/${encodeURIComponent(code)}`}>Details ↗</Link>}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </DashboardLayout>
  );
}
