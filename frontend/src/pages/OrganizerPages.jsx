import { useEffect, useState } from "react";
import { Link } from "react-router";
import { apiRequest } from "../services/api";
import { PublicLayout } from "./PublicPages";

const unwrap = (payload) => payload?.data ?? payload;

function dateTime(value) {
  if (!value) return "";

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

function OrganizerNav() {
  return (
    <div className="participant-nav">
      <div>
        <span className="eyebrow">ORGANIZER WORKSPACE</span>
        <h2>Event operations</h2>
      </div>
      <nav>
        <Link to="/organizer/dashboard">Dashboard</Link>
        <Link to="/organizer/events">Manage Events</Link>
        <Link to="/events">Public Catalogue</Link>
      </nav>
    </div>
  );
}

function OrganizerStats({ summary = {} }) {
  const stats = [
    ["TOTAL EVENTS", summary.totalEvents ?? summary.total ?? 0],
    ["DRAFTS", summary.draft ?? summary.drafts ?? 0],
    ["PUBLISHED", summary.published ?? 0],
    ["UPCOMING", summary.upcoming ?? 0],
    ["OPEN", summary.open ?? 0],
    ["CLOSED", summary.closed ?? 0]
  ];

  return (
    <div className="organizer-stats">
      {stats.map(([label, value]) => (
        <div className="dashboard-stat" key={label}>
          <span>{label}</span>
          <strong>{value}</strong>
        </div>
      ))}
    </div>
  );
}

export function OrganizerDashboard() {
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    apiRequest("/organizer/dashboard")
      .then((payload) => setDashboard(unwrap(payload)))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const summary = dashboard?.summary || dashboard?.stats || dashboard || {};
  const events = dashboard?.events || dashboard?.recentEvents || [];

  return (
    <PublicLayout>
      <main className="page-container workspace-container">
        <OrganizerNav />

        <div className="page-heading workspace-heading">
          <span className="eyebrow">ORGANIZER OVERVIEW</span>
          <h1>Organizer Dashboard</h1>
          <p>Manage your festival events, monitor registrations, and control publication.</p>
        </div>

        {error && <div className="notice notice-error">{error}</div>}
        {loading ? <p className="muted-text">Loading organizer workspace...</p> : (
          <>
            <OrganizerStats summary={summary} />

            <section className="workspace-section">
              <div className="section-heading">
                <div>
                  <span className="eyebrow">YOUR EVENT PORTFOLIO</span>
                  <h2>Recent events</h2>
                </div>
                <Link to="/organizer/events" className="button button-primary">
                  Manage Events
                </Link>
              </div>

              {events.length === 0 ? (
                <div className="empty-state">
                  <span className="empty-icon">＋</span>
                  <h2>No events created</h2>
                  <p>Create your first event draft to begin.</p>
                  <Link to="/organizer/events" className="button button-primary">
                    Create Event
                  </Link>
                </div>
              ) : (
                <div className="management-list">
                  {events.slice(0, 5).map((event) => (
                    <div className="management-row" key={event.id || event.code}>
                      <div>
                        <span className="event-code">{event.code}</span>
                        <h3>{event.title}</h3>
                        <span className="muted-text">{event.format}</span>
                      </div>
                      <span className={`state-pill state-${String(event.state || event.publicationStatus || "").toLowerCase()}`}>
                        {event.state || event.publicationStatus}
                      </span>
                      <Link to="/organizer/events">Manage ↗</Link>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </main>
    </PublicLayout>
  );
}

const emptyEvent = {
  code: "",
  title: "",
  description: "",
  format: "Workshop",
  capacity: 24,
  fee: 0,
  openingAt: "",
  closingAt: ""
};

function EventEditor({ event, onSaved, onCancel }) {
  const [form, setForm] = useState(event ? {
    code: event.code || "",
    title: event.title || "",
    description: event.description || "",
    format: event.format || "Workshop",
    capacity: event.capacity ?? 24,
    fee: event.fee ?? 0,
    openingAt: dateTime(event.openingAt),
    closingAt: dateTime(event.closingAt)
  } : emptyEvent);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  function update(key, value) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function submit(e) {
    e.preventDefault();
    setSaving(true);
    setError("");

    const body = {
      ...form,
      capacity: Number(form.capacity),
      fee: Number(form.fee),
      openingAt: form.openingAt,
      closingAt: form.closingAt
    };

    try {
      if (event?.id) {
        const { code, ...updateBody } = body;

        await apiRequest(`/organizer/events/${event.id}`, {
          method: "PUT",
          body: updateBody
        });
      } else {
        await apiRequest("/organizer/events", {
          method: "POST",
          body
        });
      }

      onSaved();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="event-editor" onSubmit={submit}>
      <div className="section-heading">
        <div>
          <span className="eyebrow">{event ? "UPDATE EVENT DETAILS" : "NEW EVENT DRAFT"}</span>
          <h2>{event ? "Edit Event" : "Create Event"}</h2>
        </div>
        <button type="button" className="button button-secondary" onClick={onCancel}>
          Cancel
        </button>
      </div>

      {error && <div className="notice notice-error">{error}</div>}

      <div className="editor-grid">
        <div>
          <label htmlFor="event-code">Event code</label>
          <input
            id="event-code"
            required
            maxLength={30}
            disabled={Boolean(event)}
            pattern="[A-Za-z0-9]+"
            value={form.code}
            onChange={(e) => update("code", e.target.value.toUpperCase())}
            placeholder="E.G. AIWORKSHOP01"
          />
        </div>

        <div>
          <label htmlFor="event-title">Event title</label>
          <input id="event-title" required value={form.title}
            onChange={(e) => update("title", e.target.value)} />
        </div>

        <div className="editor-wide">
          <label htmlFor="event-description">Description</label>
          <textarea id="event-description" required rows={5} value={form.description}
            onChange={(e) => update("description", e.target.value)} />
        </div>

        <div>
          <label htmlFor="event-format">Format</label>
          <select id="event-format" value={form.format}
            onChange={(e) => update("format", e.target.value)}>
            <option value="Workshop">Workshop</option>
            <option value="Competition">Competition</option>
          </select>
        </div>

        <div>
          <label htmlFor="event-capacity">Capacity (maximum 24)</label>
          <input id="event-capacity" type="number" min="1" max="24" required
            value={form.capacity} onChange={(e) => update("capacity", e.target.value)} />
        </div>

        <div>
          <label htmlFor="event-fee">Registration fee (PKR)</label>
          <input id="event-fee" type="number" min="0" max="6000" required
            value={form.fee} onChange={(e) => update("fee", e.target.value)} />
        </div>

        <div>
          <label htmlFor="event-opening">Registration opens (Pakistan local time)</label>
          <input id="event-opening" type="datetime-local" required
            value={form.openingAt} onChange={(e) => update("openingAt", e.target.value)} />
        </div>

        <div>
          <label htmlFor="event-closing">Registration closes (Pakistan local time)</label>
          <input id="event-closing" type="datetime-local" required
            value={form.closingAt} onChange={(e) => update("closingAt", e.target.value)} />
        </div>
      </div>

      <p className="editor-hint">
        New events are saved as Draft. The server validates dates, ownership,
        workshop overlap limits, and publication rules.
      </p>

      <button className="button button-primary" disabled={saving}>
        {saving ? "Saving..." : "Save"}
      </button>
    </form>
  );
}

export function ManageEventsPage() {
  const [events, setEvents] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [editorEvent, setEditorEvent] = useState(null);
  const [showEditor, setShowEditor] = useState(false);
  const [busyId, setBusyId] = useState("");

  async function loadEvents() {
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      const payload = unwrap(await apiRequest(`/organizer/events?${params.toString()}`));
      setEvents(Array.isArray(payload) ? payload : (
        payload?.events || payload?.items || payload?.results || []
      ));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const timer = setTimeout(loadEvents, 250);
    return () => clearTimeout(timer);
  }, [search]);

  async function changePublication(event, action) {
    setBusyId(event.id);
    setError("");
    setNotice("");

    try {
      await apiRequest(`/organizer/events/${event.id}/${action}`, {
        method: "PATCH",
        body: {}
      });
      setNotice(action === "publish" ? "Event published successfully." : "Event unpublished successfully.");
      await loadEvents();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId("");
    }
  }

  async function editEvent(event) {
    setError("");
    try {
      const payload = unwrap(await apiRequest(`/organizer/events/${event.id}`));
      setEditorEvent(payload?.event || payload);
      setShowEditor(true);
    } catch (err) {
      setError(err.message);
    }
  }

  async function saved() {
    setShowEditor(false);
    setEditorEvent(null);
    setNotice("Event saved as a draft.");
    await loadEvents();
  }

  return (
    <PublicLayout>
      <main className="page-container workspace-container">
        <OrganizerNav />

        <div className="page-heading workspace-heading">
          <span className="eyebrow">EVENT OPERATIONS</span>
          <h1>Manage Events</h1>
          <p>Create event drafts, update details, and control publication status.</p>
        </div>

        {error && <div className="notice notice-error">{error}</div>}
        {notice && <div className="notice notice-success">{notice}</div>}

        {showEditor ? (
          <EventEditor
            event={editorEvent}
            onSaved={saved}
            onCancel={() => {
              setShowEditor(false);
              setEditorEvent(null);
            }}
          />
        ) : (
          <>
            <div className="management-toolbar">
              <div className="management-search">
                <label htmlFor="manage-search">Search by title or event code</label>
                <input id="manage-search" value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search your events..." />
              </div>
              <button className="button button-primary" onClick={() => {
                setEditorEvent(null);
                setShowEditor(true);
              }}>
                + Create Event
              </button>
            </div>

            {loading ? <p className="muted-text">Loading your events...</p> : (
              events.length === 0 ? (
                <div className="empty-state">
                  <h2>No events match your search</h2>
                  <p>Create a new draft or change your search.</p>
                </div>
              ) : (
                <div className="management-list">
                  {events.map((event) => {
                    const published = event.publicationStatus === "Published";
                    const state = event.state || event.registrationState || "—";
                    return (
                      <article className="management-row event-management-row" key={event.id}>
                        <div className="management-event-info">
                          <span className="event-code">{event.code}</span>
                          <h3>{event.title}</h3>
                          <span className="muted-text">
                            {event.format} · Capacity {event.capacity} · PKR {event.fee}
                          </span>
                        </div>
                        <div className="management-status">
                          <span className={`state-pill state-${String(event.publicationStatus || "").toLowerCase()}`}>
                            {event.publicationStatus || "Draft"}
                          </span>
                          <span className="muted-text">{published ? state : "Not public"}</span>
                        </div>
                        <div className="management-actions">
                          <button className="button button-secondary" onClick={() => editEvent(event)}>
                            Edit
                          </button>
                          {published ? (
                            <button className="button button-secondary"
                              disabled={busyId === event.id}
                              onClick={() => changePublication(event, "unpublish")}>
                              {busyId === event.id ? "Working..." : "Unpublish"}
                            </button>
                          ) : (
                            <button className="button button-primary"
                              disabled={busyId === event.id}
                              onClick={() => changePublication(event, "publish")}>
                              {busyId === event.id ? "Working..." : "Publish"}
                            </button>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )
            )}
          </>
        )}
      </main>
    </PublicLayout>
  );
}





