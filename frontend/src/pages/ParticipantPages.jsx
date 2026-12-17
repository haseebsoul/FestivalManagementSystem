import { useEffect, useState } from "react";
import { Link } from "react-router";
import { apiRequest } from "../services/api";
import { useAuth } from "../context/AuthContext";
import { PublicLayout } from "./PublicPages";

function unwrap(payload) {
  return payload?.data ?? payload;
}

function dateLabel(value) {
  if (!value) return "—";
  return new Date(value).toLocaleString("en-PK", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Karachi"
  });
}

function ParticipantNavigation() {
  const { user } = useAuth();

  return (
    <div className="participant-nav">
      <div>
        <span className="eyebrow">PARTICIPANT WORKSPACE</span>
        <h2>Hello, {user?.name || "Participant"}</h2>
      </div>
      <nav>
        <Link to="/participant/dashboard">Dashboard</Link>
        <Link to="/participant/profile">My Profile</Link>
        <Link to="/events">Browse Events</Link>
      </nav>
    </div>
  );
}

export function ParticipantDashboard() {
  const { user } = useAuth();
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    apiRequest("/participant/dashboard")
      .then((payload) => setDashboard(unwrap(payload)))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const registrations =
    dashboard?.registrations ||
    dashboard?.events ||
    dashboard?.myRegistrations ||
    [];

  const total = dashboard?.totalRegistrations ?? registrations.length;

  return (
    <PublicLayout>
      <main className="page-container workspace-container">
        <ParticipantNavigation />

        <div className="page-heading workspace-heading">
          <span className="eyebrow">YOUR FESTIVAL ACTIVITY</span>
          <h1>Participant Dashboard</h1>
          <p>Track your registrations and explore upcoming opportunities.</p>
        </div>

        {error && <div className="notice notice-error">{error}</div>}

        <div className="dashboard-stats">
          <div className="dashboard-stat">
            <span>REGISTERED EVENTS</span>
            <strong>{loading ? "—" : total}</strong>
          </div>
          <div className="dashboard-stat">
            <span>ACCOUNT ROLE</span>
            <strong>Participant</strong>
          </div>
          <div className="dashboard-stat">
            <span>ACADEMIC DIVISION</span>
            <strong>{user?.academicDivision || user?.division || "—"}</strong>
          </div>
        </div>

        <section className="workspace-section">
          <div className="section-heading">
            <div>
              <span className="eyebrow">YOUR ACTIVITY</span>
              <h2>My registrations</h2>
            </div>
            <Link to="/events" className="button button-primary">Browse Events</Link>
          </div>

          {loading && <p className="muted-text">Loading your registrations...</p>}

          {!loading && registrations.length === 0 && (
            <div className="empty-state">
              <span className="empty-icon">＋</span>
              <h2>No registrations yet</h2>
              <p>Explore the event catalogue and find your first challenge.</p>
              <Link to="/events" className="button button-primary">Browse Events</Link>
            </div>
          )}

          <div className="registration-list">
            {registrations.map((item, index) => {
              const event = item.event || item.eventId || item;
              const code = event.code || item.code;
              return (
                <article className="registration-card" key={item._id || code || index}>
                  <div>
                    <span className="event-code">{code || "EVENT"}</span>
                    <h3>{event.title || item.title || "Registered event"}</h3>
                    <span className="muted-text">
                      {event.format || item.format || "Event"}
                    </span>
                  </div>
                  <div className="registration-meta">
                    <span>Registration state</span>
                    <strong>{event.state || item.state || "Registered"}</strong>
                  </div>
                  <div className="registration-meta">
                    <span>Registration date</span>
                    <strong>{dateLabel(item.registeredAt || item.createdAt)}</strong>
                  </div>
                  {code && <Link to={`/events/${code}`}>View event ↗</Link>}
                </article>
              );
            })}
          </div>
        </section>
      </main>
    </PublicLayout>
  );
}

export function ParticipantProfile() {
  const [profile, setProfile] = useState(null);
  const [form, setForm] = useState({ name: "", university: "" });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    apiRequest("/participant/profile")
      .then((payload) => {
        const data = unwrap(payload)?.user || unwrap(payload)?.profile || unwrap(payload);
        setProfile(data);
        setForm({
          name: data?.name || "",
          university: data?.university || ""
        });
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  async function submit(e) {
    e.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");

    try {
      const payload = await apiRequest("/participant/profile", {
        method: "PATCH",
        body: form
      });

      const updated = unwrap(payload)?.user || unwrap(payload)?.profile || unwrap(payload);
      setProfile(updated);
      setForm({
        name: updated?.name || form.name,
        university: updated?.university || form.university
      });
      setMessage(payload?.message || "Profile updated successfully.");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <PublicLayout>
      <main className="page-container workspace-container">
        <ParticipantNavigation />

        <div className="page-heading workspace-heading">
          <span className="eyebrow">ACCOUNT SETTINGS</span>
          <h1>My Profile</h1>
          <p>View your participant information and update permitted details.</p>
        </div>

        {loading && <p className="muted-text">Loading profile...</p>}
        {error && <div className="notice notice-error">{error}</div>}
        {message && <div className="notice notice-success">{message}</div>}

        {!loading && profile && (
          <form className="profile-panel" onSubmit={submit}>
            <div className="profile-avatar">
              {(profile.name || "P").trim().charAt(0).toUpperCase()}
            </div>

            <div className="profile-readonly">
              <span>EMAIL ADDRESS</span>
              <strong>{profile.email}</strong>
              <small>Email address cannot be changed.</small>
            </div>

            <div className="profile-readonly">
              <span>ACADEMIC DIVISION</span>
              <strong>{profile.academicDivision || profile.division || "—"}</strong>
              <small>Academic division cannot be changed.</small>
            </div>

            <label htmlFor="profile-name">Full name</label>
            <input
              id="profile-name"
              required
              value={form.name}
              onChange={(e) => setForm((current) => ({ ...current, name: e.target.value }))}
            />

            <label htmlFor="profile-university">University</label>
            <input
              id="profile-university"
              required
              value={form.university}
              onChange={(e) => setForm((current) => ({ ...current, university: e.target.value }))}
            />

            <button className="button button-primary" disabled={saving}>
              {saving ? "Saving..." : "Save"}
            </button>
          </form>
        )}
      </main>
    </PublicLayout>
  );
}
