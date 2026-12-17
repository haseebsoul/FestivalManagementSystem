import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { apiRequest } from "../services/api";
import { useAuth } from "../context/AuthContext";

function unwrap(payload) {
  return payload?.data ?? payload;
}

function formatDate(value) {
  if (!value) return "Not configured";
  return new Date(value).toLocaleString("en-PK", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Karachi"
  });
}

function destination(role) {
  return {
    participant: "/participant/dashboard",
    organizer: "/organizer/dashboard",
    admin: "/admin/dashboard",
    judge: "/judge"
  }[role] || "/";
}

export function PublicLayout({ children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    navigate("/");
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
              <Link className="nav-link" to={destination(user.role)}>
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

export function HomePage() {
  const [home, setHome] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    apiRequest("/home")
      .then((payload) => setHome(unwrap(payload)))
      .catch((err) => setError(err.message));
  }, []);

  const deadlines = home?.upcomingDeadlines || home?.deadlines || [];

  return (
    <PublicLayout>
      <main>
        <section className="hero-section public-hero">
          <div className="hero-copy">
            <span className="eyebrow">THREE DAYS · ONE TECHNOLOGY COMMUNITY · P27</span>
            <h1>Ideas become<br /><span>innovation.</span></h1>
            <p>
              Discover workshops, compete with brilliant minds, and experience
              a university festival built around technology and creativity.
            </p>
            <div className="hero-actions">
              <Link to="/events" className="button button-primary">
                Browse Events <span>↗</span>
              </Link>
              <Link to="/register" className="button button-secondary">
                Register
              </Link>
            </div>
          </div>

          <div className="hero-art">
            <div className="art-orbit orbit-one" />
            <div className="art-orbit orbit-two" />
            <div className="art-core"><span>F</span></div>
            <span className="art-label label-top">CREATE</span>
            <span className="art-label label-bottom">COMPETE · CONNECT</span>
          </div>
        </section>

        <section className="home-stats">
          <div className="home-stat">
            <span>FESTIVAL</span>
            <strong>{home?.title || "University Technology Festival"}</strong>
          </div>
          <div className="home-stat">
            <span>PROFILE ID</span>
            <strong>{home?.profileId || "P27"}</strong>
          </div>
          <div className="home-stat">
            <span>PUBLISHED EVENTS</span>
            <strong>{home?.publishedEventsCount ?? home?.publishedEventCount ?? "—"}</strong>
          </div>
          <div className="home-stat">
            <span>FESTIVAL DATES</span>
            <strong>
              {home?.firstFestivalDate
                ? `${home.firstFestivalDate} — ${home.lastFestivalDate}`
                : "Awaiting configuration"}
            </strong>
          </div>
        </section>

        <section className="content-section">
          <div className="section-heading">
            <div>
              <span className="eyebrow">THE FESTIVAL CLOCK</span>
              <h2>Festival information</h2>
            </div>
            <span className="live-clock">
              {home?.festivalClockAt ? formatDate(home.festivalClockAt) : "Not configured"}
              <small>Pakistan time</small>
            </span>
          </div>

          {error && <div className="notice notice-error">{error}</div>}

          <div className="deadline-panel">
            <div>
              <span className="eyebrow">DON'T MISS OUT</span>
              <h3>Upcoming registration deadlines</h3>
              <p>Published events with the earliest closing times.</p>
            </div>

            <div className="deadline-list">
              {deadlines.length ? deadlines.map((event) => (
                <Link
                  to={`/events/${event.code}`}
                  className="deadline-row"
                  key={event.code}
                >
                  <span className="event-code">{event.code}</span>
                  <span className="deadline-name">{event.title}</span>
                  <span className="deadline-time">{formatDate(event.closingAt)}</span>
                  <span>↗</span>
                </Link>
              )) : (
                <p className="muted-text">
                  {error ? "Festival information is currently unavailable." : "No upcoming registration deadlines."}
                </p>
              )}
            </div>
          </div>
        </section>

        <section className="intro-strip">
          <div>
            <span className="strip-index">01 / EXPLORE</span>
            <h2>Your next challenge starts here.</h2>
          </div>
          <Link to="/events" className="button button-primary">Explore all events ↗</Link>
        </section>
      </main>
    </PublicLayout>
  );
}

export function EventsPage() {
  const [filters, setFilters] = useState({
    search: "",
    format: "",
    state: "",
    sort: "",
    page: 1
  });
  const [events, setEvents] = useState([]);
  const [pagination, setPagination] = useState({});
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadEvents(currentFilters = filters) {
    setLoading(true);
    setError("");

    const params = new URLSearchParams();
    Object.entries(currentFilters).forEach(([key, value]) => {
      if (value !== "" && value !== null && value !== undefined) {
        params.set(key, String(value));
      }
    });

    try {
      const payload = unwrap(await apiRequest(`/events?${params.toString()}`));
      const list = Array.isArray(payload) ? payload : (
        payload?.events || payload?.results || payload?.items || []
      );

      setEvents(list);
      setPagination(payload?.pagination || {});
      setTotal(
        payload?.total ??
        payload?.totalResults ??
        payload?.resultCount ??
        payload?.pagination?.total ??
        list.length
      );
    } catch (err) {
      setError(err.message);
      setEvents([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadEvents(filters);
  }, [filters]);

  function updateFilter(key, value) {
    setFilters((current) => ({ ...current, [key]: value, page: 1 }));
  }

  function clearFilters() {
    setFilters({ search: "", format: "", state: "", sort: "", page: 1 });
  }

  const currentPage = pagination?.page || filters.page;
  const totalPages = pagination?.totalPages || 1;

  return (
    <PublicLayout>
      <main className="page-container">
        <div className="page-heading">
          <span className="eyebrow">DISCOVER · PARTICIPATE · COMPETE</span>
          <h1>Events</h1>
          <p>Find the right workshop or competition and secure your place.</p>
        </div>

        <section className="filter-panel">
          <div className="filter-search">
            <label htmlFor="event-search">Search events</label>
            <input
              id="event-search"
              value={filters.search}
              onChange={(e) => updateFilter("search", e.target.value)}
              placeholder="Search by event title..."
            />
          </div>

          <div className="filter-field">
            <label htmlFor="event-format">Format</label>
            <select
              id="event-format"
              value={filters.format}
              onChange={(e) => updateFilter("format", e.target.value)}
            >
              <option value="">All formats</option>
              <option value="Workshop">Workshop</option>
              <option value="Competition">Competition</option>
            </select>
          </div>

          <div className="filter-field">
            <label htmlFor="event-state">Registration state</label>
            <select
              id="event-state"
              value={filters.state}
              onChange={(e) => updateFilter("state", e.target.value)}
            >
              <option value="">All states</option>
              <option value="Upcoming">Upcoming</option>
              <option value="Open">Open</option>
              <option value="Closed">Closed</option>
            </select>
          </div>

          <div className="filter-field">
            <label htmlFor="event-sort">Sort by</label>
            <select
              id="event-sort"
              value={filters.sort}
              onChange={(e) => updateFilter("sort", e.target.value)}
            >
              <option value="">Default order</option>
              <option value="fee">Fee</option>
              <option value="closing">Closing time</option>
            </select>
          </div>

          <button className="button button-secondary clear-button" onClick={clearFilters}>
            Clear Filters
          </button>
        </section>

        <div className="results-heading">
          <span>{total} results</span>
          {loading && <span className="muted-text">Loading events...</span>}
        </div>

        {error && <div className="notice notice-error">{error}</div>}

        {!loading && !error && events.length === 0 && (
          <div className="empty-state">
            <span className="empty-icon">⌕</span>
            <h2>No events found</h2>
            <p>Try changing your search or filters.</p>
            <button className="button button-secondary" onClick={clearFilters}>
              Clear Filters
            </button>
          </div>
        )}

        <div className="event-grid">
          {events.map((event) => (
            <article className="event-card" key={event.code}>
              <div className="event-card-top">
                <span className="event-code">{event.code}</span>
                <span className={`state-pill state-${String(event.state || "").toLowerCase()}`}>
                  {event.state || "Unknown"}
                </span>
              </div>
              <span className="event-format">{event.format}</span>
              <h2>{event.title}</h2>
              <div className="event-card-meta">
                <span>Registration closes</span>
                <strong>{formatDate(event.closingAt)}</strong>
              </div>
              <div className="event-card-bottom">
                <strong>{Number(event.fee) === 0 ? "Free" : `PKR ${event.fee}`}</strong>
                <Link to={`/events/${event.code}`}>View Details ↗</Link>
              </div>
            </article>
          ))}
        </div>

        {events.length > 0 && (
          <div className="pagination">
            <button
              className="button button-secondary"
              disabled={currentPage <= 1}
              onClick={() => updateFilter("page", currentPage - 1)}
            >
              Previous
            </button>
            <span>Page {currentPage} of {totalPages}</span>
            <button
              className="button button-secondary"
              disabled={currentPage >= totalPages}
              onClick={() => updateFilter("page", currentPage + 1)}
            >
              Next
            </button>
          </div>
        )}
      </main>
    </PublicLayout>
  );
}

export function EventDetailsPage() {
  const { code } = useParams();
  const { user } = useAuth();
  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [registering, setRegistering] = useState(false);

  useEffect(() => {
    apiRequest(`/events/${encodeURIComponent(code)}`)
      .then((payload) => setEvent(unwrap(payload)?.event || unwrap(payload)))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [code]);

  async function register() {
    setRegistering(true);
    setMessage("");
    try {
      const payload = await apiRequest(`/participant/events/${encodeURIComponent(code)}/register`, {
        method: "POST",
        body: {}
      });
      setMessage(payload?.message || "Registration completed successfully.");
    } catch (err) {
      setMessage(err.message);
    } finally {
      setRegistering(false);
    }
  }

  if (loading) {
    return <PublicLayout><main className="page-container"><p>Loading event...</p></main></PublicLayout>;
  }

  if (error || !event) {
    return (
      <PublicLayout>
        <main className="page-container">
          <div className="notice notice-error">{error || "Event not found."}</div>
          <Link to="/events" className="button button-secondary">Back to Events</Link>
        </main>
      </PublicLayout>
    );
  }

  return (
    <PublicLayout>
      <main className="page-container detail-container">
        <Link to="/events" className="back-link">← Back to Events</Link>
        <div className="detail-header">
          <div>
            <span className="eyebrow">{event.code} · {event.format}</span>
            <h1>{event.title}</h1>
          </div>
          <span className={`state-pill state-${String(event.state || "").toLowerCase()}`}>
            {event.state}
          </span>
        </div>

        <div className="detail-layout">
          <section className="detail-main">
            <span className="eyebrow">ABOUT THIS EVENT</span>
            <h2>Event overview</h2>
            <p className="detail-description">{event.description}</p>
            <div className="detail-organizer">
              <span>Organized by</span>
              <strong>
                {event.organizer?.name || event.organizerName || "Festival Organizer"}
              </strong>
            </div>
          </section>

          <aside className="detail-aside">
            <div className="detail-fact">
              <span>Registration fee</span>
              <strong>{Number(event.fee) === 0 ? "Free" : `PKR ${event.fee}`}</strong>
            </div>
            <div className="detail-fact">
              <span>Capacity</span>
              <strong>{event.capacity} entries</strong>
            </div>
            <div className="detail-fact">
              <span>Registration opens</span>
              <strong>{formatDate(event.openingAt)}</strong>
            </div>
            <div className="detail-fact">
              <span>Registration closes</span>
              <strong>{formatDate(event.closingAt)}</strong>
            </div>

            {user?.role === "participant" && event.state === "Open" && (
              <button
                className="button button-primary full-button"
                disabled={registering}
                onClick={register}
              >
                {registering ? "Registering..." : "Register for Event"}
              </button>
            )}

            {!user && (
              <Link to="/login" className="button button-primary full-button">
                Sign In to Register
              </Link>
            )}

            {user && user.role !== "participant" && (
              <p className="muted-text">Participant accounts are required to register.</p>
            )}

            {message && <div className="notice">{message}</div>}
          </aside>
        </div>
      </main>
    </PublicLayout>
  );
}

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      const user = await login({ email, password });
      navigate(destination(user.role), { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <PublicLayout>
      <main className="auth-page">
        <form className="auth-panel" onSubmit={submit}>
          <span className="eyebrow">WELCOME BACK</span>
          <h1>Sign In</h1>
          <p>Access your festival workspace.</p>

          {error && <div className="notice notice-error">{error}</div>}

          <label htmlFor="login-email">Email address</label>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@university.edu"
          />

          <label htmlFor="login-password">Password</label>
          <input
            id="login-password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter your password"
          />

          <button className="button button-primary full-button" disabled={submitting}>
            {submitting ? "Signing In..." : "Sign In"}
          </button>

          <p className="auth-footnote">
            New to the festival? <Link to="/register">Create a participant account</Link>
          </p>
        </form>
      </main>
    </PublicLayout>
  );
}

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    university: "",
    academicDivision: "A"
  });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function update(key, value) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function submit(e) {
    e.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      await register(form);
      navigate("/login", {
        replace: true,
        state: { message: "Your participant account has been created. Sign in to continue." }
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <PublicLayout>
      <main className="auth-page">
        <form className="auth-panel register-panel" onSubmit={submit}>
          <span className="eyebrow">JOIN THE FESTIVAL</span>
          <h1>Register</h1>
          <p>Create your participant account.</p>

          {error && <div className="notice notice-error">{error}</div>}

          <label htmlFor="register-name">Full name</label>
          <input id="register-name" required value={form.name}
            onChange={(e) => update("name", e.target.value)} />

          <label htmlFor="register-email">Email address</label>
          <input id="register-email" type="email" required value={form.email}
            onChange={(e) => update("email", e.target.value)} />

          <label htmlFor="register-password">Password</label>
          <input id="register-password" type="password" required minLength={10}
            autoComplete="new-password" value={form.password}
            onChange={(e) => update("password", e.target.value)} />

          <label htmlFor="register-university">University</label>
          <input id="register-university" required value={form.university}
            onChange={(e) => update("university", e.target.value)} />

          <label htmlFor="register-division">Academic division</label>
          <select id="register-division" value={form.academicDivision}
            onChange={(e) => update("academicDivision", e.target.value)}>
            <option value="A">Division A</option>
            <option value="B">Division B</option>
            <option value="C">Division C</option>
          </select>

          <button className="button button-primary full-button" disabled={submitting}>
            {submitting ? "Creating Account..." : "Register"}
          </button>

          <p className="auth-footnote">
            Already registered? <Link to="/login">Sign In</Link>
          </p>
        </form>
      </main>
    </PublicLayout>
  );
}
