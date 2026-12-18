import { Link } from "react-router";
import { formatDate } from "../../utils/publicPageUtils";
import "./FeaturedEvents.css";

function formatSeats(event) {
  const available =
    event.seatsRemaining ??
    event.remainingSeats ??
    (Number.isFinite(Number(event.capacity)) && Number.isFinite(Number(event.registeredCount))
      ? Number(event.capacity) - Number(event.registeredCount)
      : null);

  return available === null || available === undefined
    ? null
    : `${Math.max(0, available)} seats available`;
}

export default function FeaturedEvents({ events = [], loading = false }) {
  const featured = Array.isArray(events) ? events.slice(0, 3) : [];

  return (
    <section className="p27-featured" id="events">
      <div className="p27-featured__heading">
        <div>
          <span className="p27-featured__eyebrow">EVENT DIRECTORY / SELECTION</span>
          <h2>Find your place in the programme.</h2>
        </div>
        <Link to="/events" className="p27-featured__catalog-link">
          Browse all events <span aria-hidden="true">↗</span>
        </Link>
      </div>

      {loading ? (
        <p className="p27-featured__status">Loading published events…</p>
      ) : featured.length ? (
        <div className="p27-featured__grid">
          {featured.map((event, index) => {
            const code = event.code || event.eventCode;
            const seats = formatSeats(event);

            return (
              <article className="p27-featured__event" key={event._id || code || index}>
                <div className={`p27-featured__art p27-featured__art--${index + 1}`}>
                  <span className="p27-featured__art-code">{code || "P27 / EVENT"}</span>
                  <span className="p27-featured__art-symbol" aria-hidden="true">
                    {index === 0 ? "⌘" : index === 1 ? "◈" : "⌬"}
                  </span>
                  <span className="p27-featured__art-footer">TECHFEST '26</span>
                </div>

                <div className="p27-featured__event-body">
                  <div className="p27-featured__event-topline">
                    <span>{event.format || "Festival event"}</span>
                    {seats && <strong>{seats}</strong>}
                  </div>
                  <h3>{event.title || "Published festival event"}</h3>
                  <div className="p27-featured__event-meta">
                    <span>REGISTRATION CLOSES</span>
                    <time>{formatDate(event.closingAt)}</time>
                  </div>
                  <Link to={code ? `/events/${encodeURIComponent(code)}` : "/events"}>
                    View event details <span aria-hidden="true">↗</span>
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="p27-featured__empty">
          <span className="p27-featured__empty-index">NO PUBLISHED EVENTS</span>
          <p>Published events will appear here when organizers release them.</p>
          <Link to="/events">Open event directory ↗</Link>
        </div>
      )}
    </section>
  );
}
