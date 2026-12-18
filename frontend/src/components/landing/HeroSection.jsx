import { Link } from "react-router";
import "./HeroSection.css";

function displayMetric(value) {
  if (value === null || value === undefined || value === "") return "—";
  return typeof value === "number" ? value.toLocaleString("en-PK") : value;
}

export default function HeroSection({ home, loading }) {
  const events = home?.publishedEventsCount ?? home?.publishedEventCount;
  const participants =
    home?.participantsCount ??
    home?.registeredParticipantsCount ??
    home?.totalParticipants;

  return (
    <section className="p27-hero" id="overview">
      <div className="p27-hero__inner">
        <div className="p27-hero__copy">
          <div className="p27-hero__eyebrow">
            <span className="p27-hero__live-dot" aria-hidden="true" />
            UNIVERSITY TECHNOLOGY FESTIVAL · P27
          </div>

          <h1>
            Build ideas.
            <br />
            <span>Make them real.</span>
          </h1>

          <p className="p27-hero__summary">
            Explore technical tracks, join hands-on workshops, and compete
            through one festival portal built for the people who make
            technology happen.
          </p>

          <div className="p27-hero__actions">
            <Link to="/events" className="p27-hero__button p27-hero__button--primary">
              Explore events <span aria-hidden="true">↗</span>
            </Link>
            <Link to="/register" className="p27-hero__button p27-hero__button--quiet">
              Create participant account
            </Link>
          </div>

          <div className="p27-hero__metrics" aria-label="Festival statistics">
            <div className="p27-hero__metric">
              <strong>{loading ? "—" : displayMetric(events)}</strong>
              <span>Published events</span>
            </div>
            <div className="p27-hero__metric">
              <strong>{loading ? "—" : displayMetric(participants)}</strong>
              <span>Participants</span>
            </div>
            <div className="p27-hero__metric">
              <strong>04</strong>
              <span>Role workspaces</span>
            </div>
          </div>
        </div>

        <div className="p27-hero__visual" aria-label="TECHFEST visual composition">
          <div className="p27-hero__visual-top">
            <span>FIELD NOTES / P27</span>
            <span>01 — 05</span>
          </div>
          <div className="p27-hero__bento">
            <div className="p27-hero__tile p27-hero__tile--large">
              <span className="p27-hero__tile-index">01 / TECHNOLOGY</span>
              <div className="p27-hero__orb" aria-hidden="true">
                <span />
                <i />
              </div>
              <strong>Ideas in motion</strong>
            </div>
            <div className="p27-hero__tile p27-hero__tile--vertical">
              <span className="p27-hero__tile-index">02 / COMMUNITY</span>
              <div className="p27-hero__columns" aria-hidden="true">
                <i /><i /><i /><i /><i />
              </div>
              <strong>Built together</strong>
            </div>
            <div className="p27-hero__tile p27-hero__tile--wide">
              <span className="p27-hero__tile-index">03 / EXPERIENCE</span>
              <strong>Learn · Build · Compete</strong>
              <span className="p27-hero__tile-arrow" aria-hidden="true">↗</span>
            </div>
          </div>
          <div className="p27-hero__visual-caption">
            <span>UNIVERSITY TECHNOLOGY FESTIVAL</span>
            <span>PAKISTAN STANDARD TIME</span>
          </div>
        </div>
      </div>
    </section>
  );
}
