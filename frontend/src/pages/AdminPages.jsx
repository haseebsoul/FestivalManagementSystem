import { useEffect, useState } from "react";
import { Link } from "react-router";
import { apiRequest } from "../services/api";
import { PublicLayout } from "./PublicPages";

const unwrap = (payload) => payload?.data ?? payload;

function AdminNav() {
  return (
    <div className="participant-nav">
      <div>
        <span className="eyebrow">ADMINISTRATION</span>
        <h2>Festival control centre</h2>
      </div>
      <nav>
        <Link to="/admin/dashboard">Dashboard</Link>
        <Link to="/admin/users">Users</Link>
        <Link to="/events">Public Catalogue</Link>
      </nav>
    </div>
  );
}

function Metric({ label, value }) {
  return (
    <div className="dashboard-stat">
      <span>{label}</span>
      <strong>{value ?? 0}</strong>
    </div>
  );
}

export function AdminDashboard() {
  const [dashboard, setDashboard] = useState(null);
  const [festival, setFestival] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([
      apiRequest("/admin/dashboard"),
      apiRequest("/admin/festival")
    ])
      .then(([dashboardData, festivalData]) => {
        setDashboard(unwrap(dashboardData));
        setFestival(unwrap(festivalData)?.festival || unwrap(festivalData));
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const data = dashboard?.summary || dashboard?.stats || dashboard || {};
  const users = data.users || dashboard?.users || {};
  const events = data.events || dashboard?.events || {};

  return (
    <PublicLayout>
      <main className="page-container workspace-container">
        <AdminNav />

        <div className="page-heading workspace-heading">
          <span className="eyebrow">SYSTEM OVERVIEW</span>
          <h1>Admin Dashboard</h1>
          <p>Monitor festival activity, manage accounts, and control the festival clock.</p>
        </div>

        {error && <div className="notice notice-error">{error}</div>}

        {loading ? <p className="muted-text">Loading administration data...</p> : (
          <>
            <section className="admin-metric-section">
              <div className="section-heading">
                <div>
                  <span className="eyebrow">ACCOUNT DIRECTORY</span>
                  <h2>Users</h2>
                </div>
                <Link to="/admin/users" className="button button-secondary">Manage Users ↗</Link>
              </div>
              <div className="dashboard-stats">
                <Metric label="TOTAL USERS" value={users.total ?? data.totalUsers} />
                <Metric label="PARTICIPANTS" value={users.participant ?? data.participants} />
                <Metric label="ORGANIZERS" value={users.organizer ?? data.organizers} />
                <Metric label="JUDGES" value={users.judge ?? data.judges} />
                <Metric label="ADMINS" value={users.admin ?? data.admins} />
              </div>
            </section>

            <section className="admin-metric-section">
              <div className="section-heading">
                <div>
                  <span className="eyebrow">EVENT DIRECTORY</span>
                  <h2>Events</h2>
                </div>
                <Link to="/events" className="button button-secondary">View Catalogue ↗</Link>
              </div>
              <div className="dashboard-stats">
                <Metric label="TOTAL EVENTS" value={events.total ?? data.totalEvents} />
                <Metric label="DRAFTS" value={events.draft ?? data.drafts} />
                <Metric label="PUBLISHED" value={events.published ?? data.publishedEvents} />
                <Metric label="UPCOMING" value={events.upcoming ?? data.upcomingEvents} />
                <Metric label="OPEN" value={events.open ?? data.openEvents} />
                <Metric label="CLOSED" value={events.closed ?? data.closedEvents} />
              </div>
            </section>

            <section className="admin-festival-summary">
              <div>
                <span className="eyebrow">FESTIVAL CONFIGURATION</span>
                <h2>{festival?.title || "Festival not configured"}</h2>
                <p>
                  {festival?.firstFestivalDate || "First date not set"}
                  {festival?.festivalClockAt
                    ? ` · Clock: ${new Date(festival.festivalClockAt).toLocaleString("en-PK", { timeZone: "Asia/Karachi" })}`
                    : ""}
                </p>
              </div>
              <Link to="/admin/users#festival-controls" className="button button-primary">
                Manage Festival
              </Link>
            </section>
          </>
        )}
      </main>
    </PublicLayout>
  );
}

function UserCreationForm({ onCreated }) {
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    role: "organizer"
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  function update(key, value) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function submit(e) {
    e.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");

    try {
      await apiRequest("/admin/users", {
        method: "POST",
        body: form
      });
      setMessage(`${form.role === "judge" ? "Judge" : "Organizer"} account created.`);
      setForm({ name: "", email: "", password: "", role: "organizer" });
      onCreated();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="admin-form-panel" onSubmit={submit}>
      <div>
        <span className="eyebrow">NEW ACCOUNT</span>
        <h2>Create User</h2>
        <p>Only organizer and judge accounts can be created here.</p>
      </div>

      {error && <div className="notice notice-error">{error}</div>}
      {message && <div className="notice notice-success">{message}</div>}

      <label htmlFor="new-user-name">Full name</label>
      <input id="new-user-name" required value={form.name}
        onChange={(e) => update("name", e.target.value)} />

      <label htmlFor="new-user-email">Email address</label>
      <input id="new-user-email" type="email" required value={form.email}
        onChange={(e) => update("email", e.target.value)} />

      <label htmlFor="new-user-password">Temporary password</label>
      <input id="new-user-password" type="password" minLength={10} required
        autoComplete="new-password" value={form.password}
        onChange={(e) => update("password", e.target.value)} />

      <label htmlFor="new-user-role">Account role</label>
      <select id="new-user-role" value={form.role}
        onChange={(e) => update("role", e.target.value)}>
        <option value="organizer">Organizer</option>
        <option value="judge">Judge</option>
      </select>

      <button className="button button-primary" disabled={saving}>
        {saving ? "Creating..." : "Create User"}
      </button>
    </form>
  );
}

function FestivalControls({ onUpdated }) {
  const [festival, setFestival] = useState(null);
  const [config, setConfig] = useState({
    title: "",
    firstFestivalDate: ""
  });
  const [initialClock, setInitialClock] = useState("");
  const [clock, setClock] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  function dateTimeInput(value) {
    const date = new Date(value);

    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Karachi",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23"
    }).formatToParts(date);

    const part = (type) =>
      parts.find((item) => item.type === type)?.value || "";

    return `${part("year")}-${part("month")}-${part("day")}T${part("hour")}:${part("minute")}`;
  }

  async function loadFestival() {
    setLoading(true);
    setError("");

    try {
      const payload = unwrap(await apiRequest("/admin/festival"));
      const data = payload?.festival || payload;

      setFestival(data);

      setConfig({
        title: data?.title || "",
        firstFestivalDate: data?.firstFestivalDate
          ? String(data.firstFestivalDate).slice(0, 10)
          : ""
      });

      setClock(
        data?.festivalClockAt
          ? dateTimeInput(data.festivalClockAt)
          : ""
      );
    } catch (err) {
      if (err.status === 404) {
        // First-time setup: no festival exists yet.
        setFestival(null);
        setConfig({
          title: "",
          firstFestivalDate: ""
        });
        setInitialClock("");
        setClock("");
      } else {
        setError(err.payload?.errors
          ?.map((item) => item.message)
          .join(" ") || err.message);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadFestival();
  }, []);

  async function saveConfiguration(e) {
    e.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");

    try {
      const body = {
        title: config.title,
        firstFestivalDate: config.firstFestivalDate
      };

      // Initial clock is required only during first-time setup.
      if (!festival) {
        body.initialClock = initialClock;
      }

      await apiRequest("/admin/festival", {
        method: "PUT",
        body
      });

      setMessage(
        festival
          ? "Festival configuration updated successfully."
          : "Festival created successfully. You can now advance its clock."
      );

      await loadFestival();
      onUpdated();
    } catch (err) {
      const validationMessages = err.payload?.errors
        ?.map((item) => item.message)
        .join(" ");

      setError(validationMessages || err.message);
    } finally {
      setSaving(false);
    }
  }

  async function advanceClock(e) {
    e.preventDefault();

    if (!festival) return;

    setSaving(true);
    setError("");
    setMessage("");

    try {
      await apiRequest("/admin/festival/clock", {
        method: "PATCH",
        body: { newClock: clock }
      });

      setMessage("Festival clock advanced successfully.");

      await loadFestival();
      onUpdated();
    } catch (err) {
      const validationMessages = err.payload?.errors
        ?.map((item) => item.message)
        .join(" ");

      setError(validationMessages || err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="festival-controls" id="festival-controls">
      <div className="section-heading">
        <div>
          <span className="eyebrow">P27 · ASIA/KARACHI</span>
          <h2>Festival Configuration</h2>
        </div>

        <span className="state-pill">
          {festival?.datesLockedAt
            ? "Dates locked"
            : festival
              ? "Configured"
              : "Initial setup"}
        </span>
      </div>

      {error && (
        <div className="notice notice-error">{error}</div>
      )}

      {message && (
        <div className="notice notice-success">{message}</div>
      )}

      {loading ? (
        <p className="muted-text">
          Loading festival configuration...
        </p>
      ) : (
        <>
          <form
            className="admin-form-panel"
            onSubmit={saveConfiguration}
          >
            <h3>
              {festival ? "Festival details" : "Step 1 — Set up your festival"}
            </h3>

            <label htmlFor="festival-title">
              Festival title
            </label>

            <input
              id="festival-title"
              type="text"
              required
              maxLength={200}
              value={config.title}
              onChange={(e) =>
                setConfig((current) => ({
                  ...current,
                  title: e.target.value
                }))
              }
            />

            <label htmlFor="festival-first-date">
              First festival date
            </label>

            <input
              id="festival-first-date"
              type="date"
              required
              disabled={Boolean(festival?.datesLockedAt)}
              value={config.firstFestivalDate}
              onChange={(e) =>
                setConfig((current) => ({
                  ...current,
                  firstFestivalDate: e.target.value
                }))
              }
            />

            {!festival && (
              <>
                <label htmlFor="festival-initial-clock">
                  Initial simulated date and time (Pakistan)
                </label>

                <input
                  id="festival-initial-clock"
                  type="datetime-local"
                  required
                  value={initialClock}
                  onChange={(e) => setInitialClock(e.target.value)}
                />

                <p className="editor-hint">
                  This is where the festival clock begins. It must be
                  at least seven days before the first festival date.
                  You can advance it later, but cannot move it backward.
                </p>
              </>
            )}

            <p className="editor-hint">
              The festival spans three consecutive calendar days.
              Dates become permanently locked after the first event
              is published.
            </p>

            <button
              className="button button-primary"
              disabled={
                saving ||
                !config.title.trim() ||
                !config.firstFestivalDate ||
                (!festival && !initialClock)
              }
            >
              {saving
                ? "Saving..."
                : festival
                  ? "Save Changes"
                  : "Create Festival"}
            </button>
          </form>

          {festival && (
            <form
              className="admin-form-panel clock-panel"
              onSubmit={advanceClock}
            >
              <div>
                <span className="eyebrow">
                  OFFICIAL FESTIVAL TIME
                </span>

                <h3>Step 2 — Advance Festival Clock</h3>

                <p>
                  Current stored clock:{" "}
                  <strong>
                    {new Date(festival.festivalClockAt).toLocaleString(
                      "en-PK",
                      { timeZone: "Asia/Karachi" }
                    )}
                  </strong>
                </p>
              </div>

              <label htmlFor="festival-clock">
                Advance clock to (Pakistan time)
              </label>

              <input
                id="festival-clock"
                type="datetime-local"
                required
                min={clock}
                value={clock}
                onChange={(e) => setClock(e.target.value)}
              />

              <p className="editor-hint">
                Select a later date and time. Event registration
                states are automatically recalculated using this
                stored clock.
              </p>

              <button
                className="button button-primary"
                disabled={saving || !clock}
              >
                {saving ? "Updating..." : "Advance Clock"}
              </button>
            </form>
          )}
        </>
      )}
    </section>
  );
}
export function AdminUsersPage() {
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadUsers() {
    setLoading(true);
    setError("");
    const params = new URLSearchParams();
    if (search.trim()) params.set("search", search.trim());
    if (role) params.set("role", role);

    try {
      const payload = unwrap(await apiRequest(`/admin/users?${params.toString()}`));
      setUsers(Array.isArray(payload) ? payload : (
        payload?.users || payload?.items || payload?.results || []
      ));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const timer = setTimeout(loadUsers, 250);
    return () => clearTimeout(timer);
  }, [search, role]);

  return (
    <PublicLayout>
      <main className="page-container workspace-container">
        <AdminNav />

        <div className="page-heading workspace-heading">
          <span className="eyebrow">ACCOUNT MANAGEMENT</span>
          <h1>Users</h1>
          <p>Review accounts and provision festival organizers and judges.</p>
        </div>

        {error && <div className="notice notice-error">{error}</div>}

        <div className="admin-users-layout">
          <section className="admin-directory">
            <div className="section-heading">
              <div>
                <span className="eyebrow">DIRECTORY</span>
                <h2>Account directory</h2>
              </div>
            </div>

            <div className="user-filters">
              <div>
                <label htmlFor="user-search">Search users</label>
                <input id="user-search" value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Name or email..." />
              </div>
              <div>
                <label htmlFor="user-role">Filter by role</label>
                <select id="user-role" value={role}
                  onChange={(e) => setRole(e.target.value)}>
                  <option value="">All roles</option>
                  <option value="participant">Participant</option>
                  <option value="organizer">Organizer</option>
                  <option value="judge">Judge</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
            </div>

            {loading ? <p className="muted-text">Loading users...</p> : (
              users.length === 0 ? (
                <div className="empty-state"><h2>No users found</h2></div>
              ) : (
                <div className="user-table-wrap">
                  <table className="user-table">
                    <thead>
                      <tr>
                        <th>Name</th>
                        <th>Email</th>
                        <th>Role</th>
                        <th>University</th>
                      </tr>
                    </thead>
                    <tbody>
                      {users.map((user) => (
                        <tr key={user._id}>
                          <td>{user.name}</td>
                          <td>{user.email}</td>
                          <td><span className={`role-pill role-${user.role}`}>{user.role}</span></td>
                          <td>{user.university || "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )
            )}
          </section>

          <UserCreationForm onCreated={loadUsers} />
        </div>

        <FestivalControls onUpdated={loadUsers} />
      </main>
    </PublicLayout>
  );
}

export function JudgePage() {
  const [identity, setIdentity] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    apiRequest("/judge/me")
      .then((payload) => setIdentity(unwrap(payload)?.user || unwrap(payload)))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <PublicLayout>
      <main className="page-container workspace-container">
        <div className="page-heading">
          <span className="eyebrow">FESTIVAL ACCESS</span>
          <h1>Judge Identity</h1>
          <p>Your account identity and assigned role.</p>
        </div>

        {error && <div className="notice notice-error">{error}</div>}
        {loading ? <p className="muted-text">Loading judge identity...</p> : identity && (
          <section className="judge-identity-panel">
            <div className="profile-avatar">
              {(identity.name || "J").charAt(0).toUpperCase()}
            </div>
            <span className="eyebrow">SIGNED-IN ACCOUNT</span>
            <h2>{identity.name}</h2>
            <p>{identity.email}</p>
            <span className="role-pill role-judge">Judge</span>
            <div className="judge-notice">
              Judge access is limited to account identity. Event and user
              management permissions are not available to this role.
            </div>
          </section>
        )}
      </main>
    </PublicLayout>
  );
}
