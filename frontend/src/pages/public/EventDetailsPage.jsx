import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import { apiRequest } from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import PublicLayout from "../../layouts/public/PublicLayout";
import { formatDate, unwrap } from "../../utils/publicPageUtils";
import "./EventDetailsPage.css";

export default function EventDetailsPage() {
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
              <strong>{event.organizer?.name || event.organizerName || "Festival Organizer"}</strong>
            </div>
          </section>

          <aside className="detail-aside">
            <div className="detail-fact"><span>Registration fee</span><strong>{Number(event.fee) === 0 ? "Free" : `PKR ${event.fee}`}</strong></div>
            <div className="detail-fact"><span>Capacity</span><strong>{event.capacity} entries</strong></div>
            <div className="detail-fact"><span>Registration opens</span><strong>{formatDate(event.openingAt)}</strong></div>
            <div className="detail-fact"><span>Registration closes</span><strong>{formatDate(event.closingAt)}</strong></div>

            {user?.role === "participant" && event.state === "Open" && (
              <button className="button button-primary full-button" disabled={registering} onClick={register}>
                {registering ? "Registering..." : "Register for Event"}
              </button>
            )}
            {!user && <Link to="/login" className="button button-primary full-button">Sign In to Register</Link>}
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
