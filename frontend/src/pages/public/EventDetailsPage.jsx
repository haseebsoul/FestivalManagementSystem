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
    let active = true;

    setLoading(true);
    setError("");
    setMessage("");

    apiRequest(`/events/${encodeURIComponent(code)}`)
      .then((response) => {
        if (!active) return;
        const payload = unwrap(response);
        setEvent(payload?.event || payload);
      })
      .catch((err) => {
        if (active) setError(err.message || "Event details could not be loaded.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [code]);

  async function register() {
    setRegistering(true);
    setMessage("");

    try {
      const response = await apiRequest(
        `/participant/events/${encodeURIComponent(code)}/register`,
        { method: "POST", body: {} }
      );
      setMessage(response?.message || "Your registration was received.");
    } catch (err) {
      setMessage(err.message || "Registration could not be completed.");
    } finally {
      setRegistering(false);
    }
  }

  const isOpen = event?.state === "Open";
  const statusTone = isOpen ? "open" : event?.state === "Closed" ? "closed" : "upcoming";

  if (loading) {
    return (
      <PublicLayout>
        <main className="p27-event-detail">
          <p className="p27-event-detail__loading">Loading event information…</p>
        </main>
      </PublicLayout>
    );
  }

  if (error || !event) {
    return (
      <PublicLayout>
        <main className="p27-event-detail">
          <div className="p27-event-detail__alert" role="alert">
            {error || "Published event not found."}
          </div>
          <Link to="/events" className="p27-event-detail__back">← Return to event directory</Link>
        </main>
      </PublicLayout>
    );
  }

  return (
    <PublicLayout>
      <main className="p27-event-detail">
        <Link to="/events" className="p27-event-detail__back">
          ← Event directory
        </Link>

        <header className="p27-event-detail__heading">
          <div>
            <span className="p27-event-detail__eyebrow">
              {event.code} / {event.format}
            </span>
            <h1>{event.title}</h1>
          </div>
          <span className={`p27-event-detail__status p27-event-detail__status--${statusTone}`}>
            <i aria-hidden="true" />
            {event.state || "Status unavailable"}
          </span>
        </header>

        <div className="p27-event-detail__layout">
          <section className="p27-event-detail__description">
            <span className="p27-event-detail__eyebrow">EVENT BRIEF</span>
            <h2>About this event</h2>
            <p>{event.description}</p>

            <div className="p27-event-detail__organizer">
              <span>ORGANIZED BY</span>
              <strong>{event.organizerName || event.organizer?.name || "Festival organizer"}</strong>
            </div>
          </section>

          <aside className="p27-event-detail__facts">
            <span className="p27-event-detail__eyebrow">REGISTRATION DETAILS</span>

            <div className="p27-event-detail__fact">
              <span>Registration fee</span>
              <strong>{Number(event.fee) === 0 ? "Free" : `PKR ${Number(event.fee).toLocaleString("en-PK")}`}</strong>
            </div>
            <div className="p27-event-detail__fact">
              <span>Maximum capacity</span>
              <strong>{event.capacity ?? "Not published"} participants</strong>
            </div>
            <div className="p27-event-detail__fact">
              <span>Registration opens</span>
              <time>{formatDate(event.openingAt)}</time>
            </div>
            <div className="p27-event-detail__fact">
              <span>Registration closes</span>
              <time>{formatDate(event.closingAt)}</time>
            </div>
            <p className="p27-event-detail__timezone">
              Schedule values are shown in Asia/Karachi (UTC+05:00).
            </p>

            {user?.role === "participant" && isOpen && (
              <button
                type="button"
                className="p27-event-detail__register"
                disabled={registering}
                onClick={register}
              >
                {registering ? "Submitting registration…" : "Register for this event"}
                <span aria-hidden="true">↗</span>
              </button>
            )}

            {!user && (
              <Link to="/login" className="p27-event-detail__register">
                Sign in to register <span aria-hidden="true">↗</span>
              </Link>
            )}

            {user?.role === "participant" && !isOpen && (
              <div className="p27-event-detail__closed">
                Registration is {event.state?.toLowerCase() || "unavailable"}.
                The event window is controlled by the official festival clock.
              </div>
            )}

            {user && user.role !== "participant" && (
              <p className="p27-event-detail__role-note">
                Participant accounts are required to register for events.
              </p>
            )}

            {message && (
              <div className="p27-event-detail__alert" role="status">
                {message}
              </div>
            )}
          </aside>
        </div>
      </main>
    </PublicLayout>
  );
}
