import { useEffect, useState } from "react";
import { apiRequest } from "../../../services/api";
import DashboardLayout from "../../../layouts/dashboard/DashboardLayout";
import { unwrap } from "../../../utils/publicPageUtils";
import EventEditor from "./EventEditor";
import "./ManageEventsPage.css";

export default function ManageEventsPage() {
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

      const response = await apiRequest(`/organizer/events?${params.toString()}`);
      const payload = unwrap(response);
      setEvents(Array.isArray(payload) ? payload : (
        payload?.events || payload?.items || payload?.results || []
      ));
    } catch (err) {
      setError(err.message || "Your events could not be loaded.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(loadEvents, 250);
    return () => window.clearTimeout(timer);
  }, [search]);

  async function editEvent(event) {
    const eventId = event.id || event._id;
    setError("");
    setNotice("");

    try {
      const response = await apiRequest(`/organizer/events/${eventId}`);
      const payload = unwrap(response);
      setEditorEvent(payload?.event || payload);
      setShowEditor(true);
    } catch (err) {
      setError(err.message || "Event details could not be loaded.");
    }
  }

  async function changePublication(event, action) {
    const eventId = event.id || event._id;
    setBusyId(eventId);
    setError("");
    setNotice("");

    try {
      const response = await apiRequest(`/organizer/events/${eventId}/${action}`, {
        method: "PATCH",
        body: {}
      });
      setNotice(response?.message || (
        action === "publish" ? "Event published successfully." : "Event unpublished successfully."
      ));
      await loadEvents();
    } catch (err) {
      setError(err.message || "Publication status could not be changed.");
    } finally {
      setBusyId("");
    }
  }

  function openNewEvent() {
    setEditorEvent(null);
    setShowEditor(true);
    setError("");
    setNotice("");
  }

  async function saved() {
    setShowEditor(false);
    setEditorEvent(null);
    setNotice("Event changes saved.");
    await loadEvents();
  }

  return (
    <DashboardLayout>
      <div className="p27-manage-events-heading">
        <span>ORGANIZER / EVENT OPERATIONS</span>
        <h1>Manage your events.</h1>
        <p>Create drafts, update registration windows, and publish events when they are ready.</p>
      </div>

      {error && <div className="p27-manage-events-alert" role="alert">{error}</div>}
      {notice && <div className="p27-manage-events-success" role="status">{notice}</div>}

      {showEditor ? (
        <EventEditor
          key={editorEvent?.id || editorEvent?._id || "new-event"}
          event={editorEvent}
          existingEvents={events}
          onSaved={saved}
          onCancel={() => {
            setShowEditor(false);
            setEditorEvent(null);
          }}
        />
      ) : (
        <>
          <div className="p27-manage-events-toolbar">
            <div>
              <label htmlFor="p27-manage-search">Search by event title or code</label>
              <input
                id="p27-manage-search"
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search your portfolio"
              />
            </div>
            <button type="button" onClick={openNewEvent}>Create event <span aria-hidden="true">＋</span></button>
          </div>

          {loading && <p className="p27-manage-events-muted">Loading your events…</p>}

          {!loading && events.length === 0 && (
            <div className="p27-manage-events-empty">
              <span>EVENT PORTFOLIO / EMPTY</span>
              <h2>No events found.</h2>
              <p>Create a draft to begin managing the festival programme.</p>
              <button type="button" onClick={openNewEvent}>Create first event</button>
            </div>
          )}

          {!loading && events.length > 0 && (
            <div className="p27-manage-events-list">
              {events.map((event) => {
                const eventId = event.id || event._id;
                const published = event.publicationStatus === "Published";

                return (
                  <article key={eventId || event.code}>
                    <div className="p27-manage-events-info">
                      <span>{event.code}</span>
                      <h2>{event.title}</h2>
                      <p>{event.format} · Capacity {event.capacity} · {Number(event.fee) === 0 ? "Free" : `PKR ${event.fee}`}</p>
                    </div>
                    <div className="p27-manage-events-state">
                      <strong className={published ? "is-published" : "is-draft"}>
                        {event.publicationStatus || "Draft"}
                      </strong>
                      <span>{published ? event.state || "Published" : "Not public"}</span>
                    </div>
                    <div className="p27-manage-events-actions">
                      <button type="button" onClick={() => editEvent(event)}>Edit</button>
                      {published ? (
                        <button
                          type="button"
                          disabled={busyId === eventId}
                          onClick={() => changePublication(event, "unpublish")}
                        >
                          {busyId === eventId ? "Working…" : "Unpublish"}
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={busyId === eventId}
                          onClick={() => changePublication(event, "publish")}
                        >
                          {busyId === eventId ? "Working…" : "Publish"}
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          <p className="p27-manage-events-rule">
            Workshop publication is limited to two overlapping published workshops per organizer.
            The server validates this rule at publication time.
          </p>
        </>
      )}
    </DashboardLayout>
  );
}
