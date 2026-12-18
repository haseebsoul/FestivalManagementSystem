import { Link } from "react-router";
import { PktTime,StatusBadge } from "../ui/DataPrimitives";
import "./EventCard.css";

import cover01 from "../../assets/events/event-cover-01.svg";
import cover02 from "../../assets/events/event-cover-02.svg";
import cover03 from "../../assets/events/event-cover-03.svg";
import cover04 from "../../assets/events/event-cover-04.svg";
import cover05 from "../../assets/events/event-cover-05.svg";
import cover06 from "../../assets/events/event-cover-06.svg";

const covers=[cover01,cover02,cover03,cover04,cover05,cover06];
function coverFor(event){
  const key=String(event.code||event.id||event._id||event.title||"event");
  let hash=0;
  for(let i=0;i<key.length;i++)hash=(hash*31+key.charCodeAt(i))>>>0;
  return covers[hash%covers.length];
}
const money=new Intl.NumberFormat("en-PK",{maximumFractionDigits:0});

export default function EventCard({event}){
  const code=event.code||event.id;
  return (
    <article className="fms-event-card">
      <Link className="fms-event-card__cover" to={`/events/${encodeURIComponent(code)}`} aria-label={`View ${event.title}`}>
        <img src={coverFor(event)} alt="Abstract local illustration for the event" width="1280" height="800" loading="lazy"/>
        <span className="fms-event-card__format">{event.format||"Event"}</span>
        <span className="fms-event-card__arrow" aria-hidden="true">↗</span>
      </Link>
      <div className="fms-event-card__body">
        <div className="fms-event-card__meta"><span className="fms-mono">{event.code||"EVENT"}</span><StatusBadge status={event.state||event.publicationStatus||"Status unavailable"}/></div>
        <h3><Link to={`/events/${encodeURIComponent(code)}`}>{event.title}</Link></h3>
        <div className="fms-event-card__window"><span>REGISTRATION WINDOW</span><PktTime start={event.openingAt} end={event.closingAt}/></div>
        <div className="fms-event-card__bottom"><span>{event.fee===undefined?"Fee not supplied":event.fee===0?"Free":`PKR ${money.format(event.fee)}`}</span><Link to={`/events/${encodeURIComponent(code)}`}>Event details <span aria-hidden="true">↗</span></Link></div>
      </div>
    </article>
  );
}