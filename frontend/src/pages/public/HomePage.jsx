import { useEffect, useState } from "react";
import { Link } from "react-router";
import { apiRequest } from "../../services/api";
import PublicLayout from "../../layouts/public/PublicLayout";
import { formatDate, unwrap } from "../../utils/publicPageUtils";
import "./HomePage.css";

export default function HomePage() {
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
