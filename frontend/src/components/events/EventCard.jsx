import { useState } from "react";
import { Link } from "react-router";
import { PktTime, StatusBadge } from "../ui/DataPrimitives";
import "./EventCard.css";
import cover01 from "../../assets/events/event-cover-01.svg";
import cover02 from "../../assets/events/event-cover-02.svg";
import cover03 from "../../assets/events/event-cover-03.svg";
import cover04 from "../../assets/events/event-cover-04.svg";
import cover05 from "../../assets/events/event-cover-05.svg";
import cover06 from "../../assets/events/event-cover-06.svg";
import cover07 from "../../assets/events/event-cover-07.svg";
import cover08 from "../../assets/events/event-cover-08.svg";

const covers = [cover01, cover02, cover03, cover04, cover05, cover06, cover07, cover08];

export function eventCoverFor(event) {
  const key = String(event?.code || event?.id || event?._id || event?.title || "event");
  let hash = 0;
  for (let index = 0; index < key.length; index += 1) {
    hash = (hash * 31 + key.charCodeAt(index)) >>> 0;
  }
  return covers[hash % covers.length];
}

const money = new Intl.NumberFormat("en-PK", { maximumFractionDigits: 0 });

export default function EventCard({ event }) {
  const [imageFailed, setImageFailed] = useState(false);
  const imageSrc = !imageFailed && event.imageUrl ? event.imageUrl : eventCoverFor(event);
  const code = event.code || event.id;
  const href = "/events/" + encodeURIComponent(code);
  const hasPublicAvailability =
    Number.isFinite(event.occupied) &&
    Number.isFinite(event.vacancies);

  return (
    <article className="fms-event-card">
      <Link className="fms-event-card__cover" to={href} aria-label={"View " + event.title}>
        <img src={imageSrc} alt={event.title ? event.title + " poster" : "Event poster"} width="1280" height="800" loading="lazy" onError={() => setImageFailed(true)} />
        <span className="fms-event-card__format">{event.format || "Event"}</span>
        <span className="fms-event-card__arrow" aria-hidden="true">↗</span>
      </Link>

      <div className="fms-event-card__body">
        <div className="fms-event-card__meta">
          <span className="fms-mono">{event.code || "EVENT"}</span>
          <StatusBadge status={event.state || event.publicationStatus || "Status unavailable"} />
        </div>

        <h2><Link to={href}>{event.title}</Link></h2>

        <div className="fms-event-card__window">
          <span>REGISTRATION WINDOW</span>
          <PktTime start={event.openingAt} end={event.closingAt} />
        </div>

        {hasPublicAvailability && (
          <div
            className="fms-event-card__availability"
            aria-label="Public event availability"
          >
            <span>PUBLIC AVAILABILITY</span>
            <strong>{event.occupied} / {event.capacity} occupied</strong>
            <small>
              {event.vacancies} {event.vacancies === 1 ? "place" : "places"} vacant
              {" · "}
              {event.queueSize ?? 0} waiting claims
            </small>
          </div>
        )}

        <div className="fms-event-card__bottom">
          <span>{event.fee === undefined ? "Fee not supplied" : event.fee === 0 ? "Free" : "PKR " + money.format(event.fee)}</span>
          <Link to={href}>Event details <span aria-hidden="true">↗</span></Link>
        </div>
      </div>
    </article>
  );
}