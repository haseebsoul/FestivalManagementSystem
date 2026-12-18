import { Link } from "react-router";
import campusArtwork from "../../assets/illustrations/campus-tech-abstract.svg";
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
          <p className="p27-hero__eyebrow">
            <span className="p27-hero__live-dot" aria-hidden="true" />
            University technology festival · P27
          </p>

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

        <figure className="p27-hero__visual">
          <img
            className="p27-hero__artwork"
            src={campusArtwork}
            alt="Illustrated university building with technology-inspired details"
            fetchPriority="high"
          />
          <figcaption className="p27-hero__visual-caption">
            A shared campus for learning, building and competition
          </figcaption>
        </figure>
      </div>
    </section>
  );
}
